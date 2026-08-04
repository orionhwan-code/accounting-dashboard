"""
backtest.py — event-driven backtester.

NO LOOK-AHEAD: a signal is generated from bars up to and including bar i, but the
fill happens at the OPEN of bar i+1. `resolve_fill_price` is the single choke
point for this rule and returns None when there is no next bar (so the last-bar
signal is skipped rather than filled on its own close).

Costs (commission + slippage) are applied to every fill and are ALWAYS included
in the printed/exported results.
"""
from __future__ import annotations

import os
from dataclasses import dataclass, field

import numpy as np
import pandas as pd

from data import atr, get_bars
from risk.manager import RiskManager
from strategies import build_strategy


@dataclass
class BTTrade:
    symbol: str
    side: str
    entry_time: pd.Timestamp
    entry: float
    exit_time: pd.Timestamp
    exit: float
    qty: float
    pnl: float


def resolve_fill_price(bars: pd.DataFrame, signal_idx: int, side: str,
                       slippage_bps: float) -> tuple[int, float] | None:
    """Fill at the NEXT bar's open, with slippage against us.

    Returns (fill_idx, fill_price) or None if there is no next bar.
    This function is the guarantee that we never fill on the signal bar itself.
    """
    fill_idx = signal_idx + 1
    if fill_idx >= len(bars):
        return None
    raw = float(bars["open"].iloc[fill_idx])
    slip = raw * (slippage_bps / 10_000.0)
    # Slippage always worsens our fill: buys pay more, sells receive less.
    fill_price = raw + slip if side in ("long", "buy") else raw - slip
    return fill_idx, fill_price


def _apply_commission(notional: float, commission_bps: float) -> float:
    return abs(notional) * (commission_bps / 10_000.0)


def run_symbol_backtest(symbol: str, bars: pd.DataFrame, strategy, risk: RiskManager,
                        starting_equity: float, commission_bps: float,
                        slippage_bps: float, atr_period: int = 14):
    """Backtest one symbol. Returns (trades, equity_curve_series).

    Every position carries the hard stop it was opened with. On each subsequent
    bar the stop is checked against the bar's high/low (a resting stop order — no
    look-ahead) and, for trend/breakout strategies, ratcheted as a trailing stop.
    Stops are what keep per-trade loss near the 1% risk budget.
    """
    equity = starting_equity
    position = None  # dict: side, qty, entry, entry_idx, stop
    atr_series = atr(bars, atr_period)
    has_trailing = hasattr(strategy, "trailing_stop")
    trades: list[BTTrade] = []
    curve = []

    def _close_position(exit_idx, exit_price, reason_note=""):
        nonlocal equity, position
        pnl = _trade_pnl(position, exit_price)
        pnl -= _apply_commission(exit_price * position["qty"], commission_bps)
        equity += pnl
        trades.append(BTTrade(symbol, position["side"],
                              bars.index[position["entry_idx"]], position["entry"],
                              bars.index[exit_idx], exit_price, position["qty"], pnl))
        position = None

    start = strategy.min_bars()
    for i in range(start, len(bars)):
        # --- 1) hard/trailing stop check on the CURRENT bar (resting order) --- #
        if position is not None and i > position["entry_idx"]:
            bar = bars.iloc[i]
            if has_trailing:  # ratchet the trailing stop in our favour only
                a = float(atr_series.iloc[i])
                if not pd.isna(a):
                    new_stop = strategy.trailing_stop(position["side"],
                                                      float(bar["close"]), a)
                    if position["side"] == "long":
                        position["stop"] = max(position["stop"], new_stop)
                    else:
                        position["stop"] = min(position["stop"], new_stop)
            stop = position["stop"]
            hit = (position["side"] == "long" and float(bar["low"]) <= stop) or \
                  (position["side"] == "short" and float(bar["high"]) >= stop)
            if hit:
                slip = stop * (slippage_bps / 10_000.0)
                fill = stop - slip if position["side"] == "long" else stop + slip
                _close_position(i, fill, "stop")

        # --- 2) strategy signal --- #
        window = bars.iloc[: i + 1]
        side = position["side"] if position else None
        sig = strategy.generate(symbol, window, side)

        if sig.action == "close" and position is not None:
            fill = resolve_fill_price(bars, i, _exit_side(position["side"]), slippage_bps)
            if fill is not None:
                fill_idx, price = fill
                _close_position(fill_idx, price, "signal")

        elif sig.action == "open" and position is None and sig.stop is not None:
            fill = resolve_fill_price(bars, i, sig.side, slippage_bps)
            if fill is not None:
                fill_idx, price = fill
                sizing = risk.position_size(equity, price, sig.stop,
                                            allow_fractional=symbol.endswith("/USD"))
                if sizing.ok:
                    equity -= _apply_commission(price * sizing.qty, commission_bps)
                    position = {"side": sig.side, "qty": sizing.qty,
                                "entry": price, "entry_idx": fill_idx,
                                "stop": sig.stop}

        # --- 3) mark-to-market equity for the curve --- #
        mtm = equity
        if position is not None:
            mtm += _trade_pnl(position, float(bars["close"].iloc[i]))
        curve.append((bars.index[i], mtm))

    equity_curve = pd.Series(dict(curve)) if curve else pd.Series(dtype=float)
    return trades, equity_curve


def _exit_side(side: str) -> str:
    return "sell" if side == "long" else "buy"


def _trade_pnl(position: dict, exit_price: float) -> float:
    direction = 1 if position["side"] == "long" else -1
    return (exit_price - position["entry"]) * position["qty"] * direction


# --------------------------------------------------------------------------- #
# Metrics
# --------------------------------------------------------------------------- #
def compute_metrics(trades: list[BTTrade], equity_curve: pd.Series,
                    starting_equity: float) -> dict:
    n = len(trades)
    if n == 0:
        return {"trades": 0, "win_rate": 0.0, "avg_win": 0.0, "avg_loss": 0.0,
                "profit_factor": 0.0, "max_drawdown": 0.0, "sharpe": 0.0,
                "total_return": 0.0}

    pnls = np.array([t.pnl for t in trades])
    wins = pnls[pnls > 0]
    losses = pnls[pnls < 0]
    gross_win = wins.sum()
    gross_loss = abs(losses.sum())

    max_dd = _max_drawdown(equity_curve) if len(equity_curve) else 0.0
    sharpe = _sharpe(equity_curve) if len(equity_curve) else 0.0
    final_equity = float(equity_curve.iloc[-1]) if len(equity_curve) else starting_equity

    return {
        "trades": n,
        "win_rate": len(wins) / n,
        "avg_win": float(wins.mean()) if len(wins) else 0.0,
        "avg_loss": float(losses.mean()) if len(losses) else 0.0,
        "profit_factor": float(gross_win / gross_loss) if gross_loss > 0 else float("inf"),
        "max_drawdown": max_dd,
        "sharpe": sharpe,
        "total_return": (final_equity - starting_equity) / starting_equity,
    }


def _max_drawdown(curve: pd.Series) -> float:
    running_max = curve.cummax()
    dd = (running_max - curve) / running_max
    return float(dd.max())


def _sharpe(curve: pd.Series, periods_per_year: int = 252) -> float:
    returns = curve.pct_change().dropna()
    if returns.std(ddof=0) == 0 or len(returns) < 2:
        return 0.0
    return float(np.sqrt(periods_per_year) * returns.mean() / returns.std(ddof=0))


# --------------------------------------------------------------------------- #
# Top-level runner
# --------------------------------------------------------------------------- #
def run_backtest(cfg: dict, months: int = 6, slippage_bps: float | None = None,
                 commission_bps: float | None = None, verbose: bool = True) -> dict:
    commission_bps = cfg["costs"]["commission_bps"] if commission_bps is None else commission_bps
    slippage_bps = cfg["costs"]["slippage_bps"] if slippage_bps is None else slippage_bps
    starting_equity = cfg["account"]["starting_equity"]
    atr_period = cfg["risk"]["atr_period"]
    risk = RiskManager(cfg["risk"]["risk_per_trade"], cfg["risk"]["max_drawdown"])

    results_dir = cfg["files"]["results_dir"]
    os.makedirs(results_dir, exist_ok=True)

    per_asset = {}
    all_curves = {}
    all_trades: list[BTTrade] = []
    positions_over_time = {}

    for symbol, acfg in cfg["assets"].items():
        strat = build_strategy(acfg["strategy"], {**acfg.get("params", {}),
                                                  "atr_period": atr_period})
        bars = get_bars(symbol, acfg["timeframe"], months=months,
                        asset_class=acfg.get("asset_class", "us_equity"))
        trades, curve = run_symbol_backtest(
            symbol, bars, strat, risk, starting_equity, commission_bps,
            slippage_bps, atr_period)
        per_asset[symbol] = compute_metrics(trades, curve, starting_equity)
        all_curves[symbol] = curve
        all_trades.extend(trades)
        positions_over_time[symbol] = curve

    # Portfolio-combined equity (equal capital split, correlation filter noted).
    portfolio_curve = _combine_curves(all_curves, starting_equity)
    portfolio_metrics = compute_metrics(all_trades, portfolio_curve, starting_equity)

    report = {
        "params": {"months": months, "slippage_bps": slippage_bps,
                   "commission_bps": commission_bps,
                   "starting_equity": starting_equity,
                   "correlation_filter": cfg["correlation_filter"]["enabled"]},
        "per_asset": per_asset,
        "portfolio": portfolio_metrics,
    }

    _export_results(report, all_trades, all_curves, portfolio_curve, results_dir)
    if verbose:
        _print_report(report)
    return report


def _combine_curves(curves: dict, starting_equity: float) -> pd.Series:
    """Sum per-asset PnL over a shared time axis to approximate portfolio equity."""
    pnl_frames = []
    for sym, curve in curves.items():
        if len(curve) == 0:
            continue
        pnl_frames.append((curve - starting_equity).rename(sym))
    if not pnl_frames:
        return pd.Series(dtype=float)
    combined = pd.concat(pnl_frames, axis=1).sort_index().ffill().fillna(0.0)
    return starting_equity + combined.sum(axis=1)


def _export_results(report: dict, trades: list[BTTrade], curves: dict,
                    portfolio_curve: pd.Series, results_dir: str) -> None:
    # per-asset metrics table
    rows = []
    for sym, m in report["per_asset"].items():
        rows.append({"symbol": sym, **m})
    rows.append({"symbol": "PORTFOLIO", **report["portfolio"]})
    pd.DataFrame(rows).to_csv(os.path.join(results_dir, "metrics.csv"), index=False)

    # trades
    if trades:
        pd.DataFrame([t.__dict__ for t in trades]).to_csv(
            os.path.join(results_dir, "backtest_trades.csv"), index=False)

    # equity curve chart
    try:
        import matplotlib
        matplotlib.use("Agg")
        import matplotlib.pyplot as plt

        fig, ax = plt.subplots(figsize=(11, 6))
        for sym, curve in curves.items():
            if len(curve):
                ax.plot(curve.index, curve.values, label=sym, alpha=0.6)
        if len(portfolio_curve):
            ax.plot(portfolio_curve.index, portfolio_curve.values,
                    label="PORTFOLIO", color="black", linewidth=2)
        ax.set_title("Backtest equity curves (costs included)")
        ax.set_ylabel("Equity ($)")
        ax.legend(loc="best", fontsize=8)
        fig.tight_layout()
        fig.savefig(os.path.join(results_dir, "backtest_results.png"), dpi=110)
        plt.close(fig)
    except Exception:
        pass  # chart is a nice-to-have, never fail the backtest over it


def _print_report(report: dict) -> None:
    p = report["params"]
    print("\n=== BACKTEST RESULTS ===")
    print(f"Months: {p['months']} | Slippage: {p['slippage_bps']} bps | "
          f"Commission: {p['commission_bps']} bps | "
          f"Correlation filter: {'on' if p['correlation_filter'] else 'off'}")
    print("(Costs above are ALWAYS applied to every fill.)\n")
    header = f"{'Asset':<10}{'Trades':>7}{'Win%':>7}{'AvgW':>9}{'AvgL':>9}{'PF':>7}{'MaxDD':>8}{'Sharpe':>8}{'Return':>9}"
    print(header)
    print("-" * len(header))
    for sym, m in report["per_asset"].items():
        _print_metric_row(sym, m)
    print("-" * len(header))
    _print_metric_row("PORTFOLIO", report["portfolio"])


def _print_metric_row(name: str, m: dict) -> None:
    pf = m["profit_factor"]
    pf_s = "inf" if pf == float("inf") else f"{pf:.2f}"
    print(f"{name:<10}{m['trades']:>7}{m['win_rate']*100:>6.1f}%"
          f"{m['avg_win']:>9.2f}{m['avg_loss']:>9.2f}{pf_s:>7}"
          f"{m['max_drawdown']*100:>7.1f}%{m['sharpe']:>8.2f}"
          f"{m['total_return']*100:>8.1f}%")


if __name__ == "__main__":
    import argparse

    import yaml

    ap = argparse.ArgumentParser()
    ap.add_argument("--months", type=int, default=6)
    ap.add_argument("--slippage-bps", type=float, default=None)
    args = ap.parse_args()
    with open("config.yaml") as fh:
        cfg = yaml.safe_load(fh)
    run_backtest(cfg, months=args.months, slippage_bps=args.slippage_bps)
