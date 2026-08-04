"""
main.py — the bot CLI.

Commands:
    python main.py backtest --months 6
    python main.py paper --dry-run
    python main.py paper --once
    python main.py live --once
    python main.py status
    python main.py stop --close-all
    python main.py resume
    python main.py report morning --dry-run      (alias for report.py)

Safety is enforced through broker.resolve_mode (the triple lock) and RiskManager
(1% per trade, 10% drawdown halt). Real money is NEVER reached unless all three
locks are present AND the `live` subcommand was used.
"""
from __future__ import annotations

import argparse
import os
import sys
import time

import yaml
from dotenv import load_dotenv

from broker import Broker, mask_secret, resolve_mode
from data import atr, get_bars, timeframe_minutes
from portfolio import Portfolio
from risk.manager import RiskManager
from strategies import build_strategy


def load_config(path: str = "config.yaml") -> dict:
    with open(path) as fh:
        return yaml.safe_load(fh)


# --------------------------------------------------------------------------- #
# Engine
# --------------------------------------------------------------------------- #
class Engine:
    def __init__(self, cfg: dict, live_flag: bool, dry_run: bool):
        self.cfg = cfg
        self.decision = resolve_mode(os.environ, live_flag=live_flag)
        self.dry_run = dry_run
        self.risk = RiskManager(cfg["risk"]["risk_per_trade"], cfg["risk"]["max_drawdown"])
        self.portfolio = Portfolio(
            cfg["account"]["starting_equity"],
            state_file=cfg["files"]["state_file"],
            trades_csv=cfg["files"]["trades_csv"],
            daily_pnl_csv=cfg["files"]["daily_pnl_csv"],
        )
        self.broker = Broker(self.decision, dry_run=dry_run)
        self.strategies = {
            sym: build_strategy(a["strategy"],
                                {**a.get("params", {}), "atr_period": cfg["risk"]["atr_period"]})
            for sym, a in cfg["assets"].items()
        }

    # --- banners --------------------------------------------------------- #
    def print_header(self) -> None:
        mode = self.decision.mode.upper()
        print("=" * 64)
        if self.decision.is_live:
            equity = self.broker.get_equity(self.portfolio.equity)
            max_loss = self.risk.max_loss_per_trade(equity)
            print("  ⚠️  ⚠️  ⚠️   LIVE TRADING — REAL MONEY   ⚠️  ⚠️  ⚠️")
            print(f"  Current account equity : ${equity:,.2f}")
            print(f"  Max loss per single trade (1%) : ${max_loss:,.2f}")
            print(f"  Endpoint : {self.decision.endpoint}")
            print("  Starting in 10 seconds — press Ctrl-C to abort.")
            print("=" * 64)
            self._countdown(10)
        else:
            print(f"  MODE: PAPER (safe)   Endpoint: {self.decision.endpoint}")
            print(f"  {self.decision.reason}")
            print(f"  Dry-run: {self.dry_run}  |  Keys: "
                  f"api={mask_secret(os.getenv('ALPACA_API_KEY'))}")
            print("=" * 64)

    @staticmethod
    def _countdown(seconds: int) -> None:
        for i in range(seconds, 0, -1):
            sys.stdout.write(f"\r  Launching live in {i:2d}s ... ")
            sys.stdout.flush()
            time.sleep(1)
        print("\r  Launching live now.            ")

    def _log_line(self, msg: str) -> None:
        # Every log line records whether this is live or paper.
        print(f"[{self.decision.mode.upper()}] {msg}")

    # --- drawdown circuit breaker --------------------------------------- #
    def check_circuit_breaker(self) -> bool:
        """Returns True if trading should halt (and performs the halt)."""
        equity = self.broker.get_equity(self.portfolio.equity)
        self.portfolio.equity = equity
        self.portfolio.update_peak()
        if self.risk.drawdown_hit(equity, self.portfolio.peak_equity):
            dd = self.risk.drawdown_pct(equity, self.portfolio.peak_equity)
            self._log_line(f"DRAWDOWN HALT: {dd*100:.1f}% below peak. "
                           "Cancelling orders, closing positions, STOPPED.")
            self.broker.cancel_all()
            self.broker.close_all_positions()
            self.portfolio.positions.clear()
            self.portfolio.stop()
            return True
        return False

    # --- one evaluation cycle across all assets ------------------------- #
    def run_cycle(self) -> None:
        if self.portfolio.is_stopped:
            self._log_line("State is STOPPED. Run `resume` to continue. Skipping.")
            return
        if self.check_circuit_breaker():
            return

        equity = self.portfolio.equity
        decisions: dict[str, str] = {}   # per-symbol outcome for the heartbeat
        orders = 0
        for symbol, acfg in self.cfg["assets"].items():
            asset_class = acfg.get("asset_class", "us_equity")
            # Schedule split: equities only when US market open; crypto 24/7.
            if not self.broker.is_market_open(asset_class):
                decisions[symbol] = "closed-mkt"
                continue

            bars = get_bars(symbol, acfg["timeframe"],
                            months=2, asset_class=asset_class)

            # Rule 4: HARD STOP, no exceptions. Before looking at any strategy
            # signal, check whether an open position has breached its stop
            # (trailing stops are ratcheted here too) and flatten it if so.
            stop_action = self._check_stop(symbol, bars, asset_class)
            if stop_action is not None:
                label, placed = stop_action
                decisions[symbol] = label
                orders += 1 if placed else 0
                continue

            side = self.portfolio.sides().get(symbol)
            sig = self.strategies[symbol].generate(symbol, bars, side)

            if sig.action == "hold":
                decisions[symbol] = "hold"
                continue

            if sig.action == "close" and symbol in self.portfolio.positions:
                label, placed = self._execute_close(symbol, sig, asset_class)
            elif sig.action == "open" and symbol not in self.portfolio.positions:
                label, placed = self._execute_open(symbol, sig, asset_class, equity)
            else:
                label, placed = "hold", False
            decisions[symbol] = label
            orders += 1 if placed else 0

        self.portfolio.record_daily_pnl(self.decision.mode)
        self.portfolio.save_state()
        self._heartbeat(decisions, orders)

    def _check_stop(self, symbol, bars, asset_class):
        """Enforce the hard/trailing stop on an open position each cycle.

        Ratchets a trailing stop in our favour, then closes the position if the
        latest price has breached the stop. Returns (label, placed) when a stop
        action was taken/previewed, or None when there is nothing to do (so the
        caller falls through to the normal strategy signal).

        NOTE: fills are market orders during trading hours — an overnight gap
        through the stop exits at the next available price, not the stop level.
        """
        import math

        pos = self.portfolio.positions.get(symbol)
        if pos is None or len(bars) == 0:
            return None

        price = float(bars["close"].iloc[-1])
        strat = self.strategies[symbol]

        # Ratchet trailing stop (breakout/trend) — only ever tighten in our favour.
        if hasattr(strat, "trailing_stop"):
            atr_val = float(atr(bars, self.cfg["risk"]["atr_period"]).iloc[-1])
            if not math.isnan(atr_val):
                new_stop = strat.trailing_stop(pos.side, price, atr_val)
                pos.stop = (max(pos.stop, new_stop) if pos.side == "long"
                            else min(pos.stop, new_stop))

        breached = (pos.side == "long" and price <= pos.stop) or \
                   (pos.side == "short" and price >= pos.stop)
        if not breached:
            return None

        exit_side = "sell" if pos.side == "long" else "buy"
        self._log_line(f"{symbol}: STOP HIT @ {price:.2f} (stop {pos.stop:.2f}) "
                       f"— flattening {pos.side}")
        result = self.broker.place_order(symbol, exit_side, pos.qty, asset_class)
        self._log_line(f"  order -> {result.detail}")
        if result.submitted:
            trade = self.portfolio.close_position(symbol, price)
            if trade:
                self._log_line(f"  realized P&L ${trade.pnl:,.2f}")
            return "STOP-hit", True
        return ("STOP-dry" if result.dry_run else "stop-fail"), False

    def _heartbeat(self, decisions: dict, orders: int) -> None:
        """One-line proof-of-life summary printed at the end of every cycle."""
        from datetime import datetime, timezone
        stamp = datetime.now(timezone.utc).strftime("%H:%M UTC")
        parts = " ".join(f"{s}={d}" for s, d in decisions.items())
        self._log_line(f"cycle done @ {stamp} — {parts} | orders={orders} "
                       f"| equity ${self.portfolio.equity:,.2f}")

    def _execute_open(self, symbol, sig, asset_class, equity):
        """Returns (label, placed) for the heartbeat summary."""
        # Rule 3: correlation filter.
        if self.risk.correlation_block(symbol, sig.side, self.portfolio.sides()):
            self._log_line(f"{symbol}: BLOCKED by correlation filter "
                           "(SPY & QQQ both long).")
            return "blocked-corr", False
        if sig.stop is None:
            return "skip-nostop", False
        sizing = self.risk.position_size(equity, sig.price, sig.stop,
                                         allow_fractional=asset_class == "crypto")
        if not sizing.ok:
            self._log_line(f"{symbol}: skip open — {sizing.reason}.")
            return "skip-size", False

        self._log_line(
            f"{symbol}: OPEN {sig.side} qty={sizing.qty:g} @≈{sig.price:.2f} "
            f"stop={sig.stop:.2f} risk=${sizing.risk_amount:.2f} ({sig.reason})")
        result = self.broker.place_order(symbol, sig.side, sizing.qty, asset_class)
        self._log_line(f"  order -> {result.detail}")
        if result.submitted:
            # Track intended position (paper broker confirms fills async in reality).
            self.portfolio.open_position(symbol, sig.side, sizing.qty,
                                         sig.price, sig.stop)
            return f"OPEN-{sig.side}", True
        return ("dry-open" if result.dry_run else "open-fail"), False

    def _execute_close(self, symbol, sig, asset_class):
        """Returns (label, placed) for the heartbeat summary."""
        pos = self.portfolio.positions[symbol]
        exit_side = "sell" if pos.side == "long" else "buy"
        self._log_line(f"{symbol}: CLOSE {pos.side} qty={pos.qty:g} ({sig.reason})")
        result = self.broker.place_order(symbol, exit_side, pos.qty, asset_class)
        self._log_line(f"  order -> {result.detail}")
        if result.submitted:
            trade = self.portfolio.close_position(symbol, sig.price)
            if trade:
                self._log_line(f"  realized P&L ${trade.pnl:,.2f}")
            return "CLOSE", True
        return ("dry-close" if result.dry_run else "close-fail"), False


# --------------------------------------------------------------------------- #
# Command handlers
# --------------------------------------------------------------------------- #
def cmd_backtest(args, cfg) -> None:
    from backtest import run_backtest
    run_backtest(cfg, months=args.months, slippage_bps=args.slippage_bps,
                 oos_frac=getattr(args, "oos_frac", 0.0))


def cmd_paper(args, cfg) -> None:
    engine = Engine(cfg, live_flag=False, dry_run=args.dry_run)
    engine.print_header()
    if args.once or args.dry_run:
        engine.run_cycle()
        return
    _continuous_loop(engine, cfg)


def cmd_live(args, cfg) -> None:
    engine = Engine(cfg, live_flag=True, dry_run=False)
    if not engine.decision.is_live:
        print("Live requested but locks incomplete — running PAPER instead.")
        print(f"Reason: {engine.decision.reason}")
    engine.print_header()
    if args.once:
        engine.run_cycle()
        return
    _continuous_loop(engine, cfg)


def _continuous_loop(engine: Engine, cfg: dict) -> None:
    """Poll each asset on its own timeframe cadence; tolerate API/downtime."""
    # Smallest timeframe drives the tick; each asset acts on its own cadence.
    intervals = {s: timeframe_minutes(a["timeframe"]) for s, a in cfg["assets"].items()}
    tick = min(intervals.values()) * 60
    print(f"Entering continuous loop (tick every {tick//60} min). Ctrl-C to stop.")
    try:
        while True:
            try:
                engine.run_cycle()
            except KeyboardInterrupt:
                raise
            except Exception as exc:
                engine._log_line(f"cycle error (continuing): {type(exc).__name__}")
            if engine.portfolio.is_stopped:
                engine._log_line("STOPPED — exiting loop. Run `resume` then restart.")
                break
            time.sleep(tick)
    except KeyboardInterrupt:
        print("\nInterrupted by user. State saved.")
        engine.portfolio.save_state()


def cmd_status(args, cfg) -> None:
    pf = Portfolio(cfg["account"]["starting_equity"],
                   state_file=cfg["files"]["state_file"],
                   trades_csv=cfg["files"]["trades_csv"],
                   daily_pnl_csv=cfg["files"]["daily_pnl_csv"])
    print("=== STATUS ===")
    print(f"State        : {pf.state}")
    print(f"Equity       : ${pf.equity:,.2f}")
    print(f"Peak equity  : ${pf.peak_equity:,.2f}")
    dd = (pf.peak_equity - pf.equity) / pf.peak_equity if pf.peak_equity else 0
    print(f"Drawdown     : {dd*100:.1f}%")
    print(f"Realized P&L : ${pf.realized_pnl:,.2f}")
    if pf.positions:
        print("Positions:")
        for sym, p in pf.positions.items():
            print(f"  {sym:<9} {p.side:<5} x{p.qty:g} @ {p.entry:.2f} stop {p.stop:.2f}")
    else:
        print("Positions    : none")


def cmd_stop(args, cfg) -> None:
    pf = Portfolio(cfg["account"]["starting_equity"],
                   state_file=cfg["files"]["state_file"],
                   trades_csv=cfg["files"]["trades_csv"],
                   daily_pnl_csv=cfg["files"]["daily_pnl_csv"])
    if args.close_all:
        # Attempt real flatten only when locks + keys allow; otherwise clear state.
        decision = resolve_mode(os.environ, live_flag=False)
        broker = Broker(decision, dry_run=False)
        broker.cancel_all()
        broker.close_all_positions()
        pf.positions.clear()
        print("Cancelled open orders and requested close of all positions.")
    pf.stop()
    print("State set to STOPPED. It will remain STOPPED until you run `resume`.")


def cmd_resume(args, cfg) -> None:
    pf = Portfolio(cfg["account"]["starting_equity"],
                   state_file=cfg["files"]["state_file"],
                   trades_csv=cfg["files"]["trades_csv"],
                   daily_pnl_csv=cfg["files"]["daily_pnl_csv"])
    pf.resume()
    print("State set to RUNNING.")


def cmd_account(args, cfg) -> None:
    """Verify the Alpaca connection and print account status (no keys shown)."""
    decision = resolve_mode(os.environ, live_flag=False)  # always paper for a check
    broker = Broker(decision, dry_run=True)
    print("=== CONNECTION CHECK ===")
    print(f"Mode     : {decision.mode.upper()}")
    print(f"Endpoint : {decision.endpoint}")
    print(f"Key      : api={mask_secret(os.getenv('ALPACA_API_KEY'))}")
    try:
        acct = broker.get_account()
    except Exception as exc:
        print(f"❌ Connection FAILED: {exc}")
        print("   Fix: paste real PAPER keys into .env, then retry.")
        return
    if acct is None:
        print("❌ No account returned.")
        return
    # Alpaca returns status as an enum (AccountStatus.ACTIVE); .value is "ACTIVE".
    status_raw = getattr(acct, "status", "UNKNOWN")
    status = str(getattr(status_raw, "value", status_raw))
    print(f"✅ Connected. Account status: {status}")
    print(f"   Equity       : ${float(acct.equity):,.2f}")
    print(f"   Cash         : ${float(acct.cash):,.2f}")
    print(f"   Buying power : ${float(acct.buying_power):,.2f}")
    if status.upper() != "ACTIVE":
        print("   ⚠️  Status is not ACTIVE — check your Alpaca dashboard.")


def cmd_report(args, cfg) -> None:
    import report as report_module
    text = (report_module.build_morning(cfg) if args.kind == "morning"
            else report_module.build_evening(cfg))
    report_module.send_telegram(text, force_dry_run=args.dry_run)


# --------------------------------------------------------------------------- #
# CLI
# --------------------------------------------------------------------------- #
def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(description="5-asset paper/live trading bot")
    sub = p.add_subparsers(dest="command", required=True)

    b = sub.add_parser("backtest")
    b.add_argument("--months", type=int, default=6)
    b.add_argument("--slippage-bps", type=float, default=None)
    b.add_argument("--oos-frac", type=float, default=0.0,
                   help="hold out this fraction of the end as out-of-sample (e.g. 0.3)")

    pa = sub.add_parser("paper")
    pa.add_argument("--dry-run", action="store_true")
    pa.add_argument("--once", action="store_true")

    # Choosing the `live` subcommand IS the explicit CLI "--live" intent — it is
    # the third real-money lock. It still only reaches real money when the two
    # env locks (ALPACA_PAPER=false, ALPACA_LIVE_CONFIRM) are also present.
    lv = sub.add_parser("live")
    lv.add_argument("--once", action="store_true")

    sub.add_parser("status")
    sub.add_parser("account")   # verify Alpaca connection (paper), show balance

    st = sub.add_parser("stop")
    st.add_argument("--close-all", action="store_true")

    sub.add_parser("resume")

    rp = sub.add_parser("report")
    rp.add_argument("kind", choices=["morning", "evening"])
    rp.add_argument("--dry-run", action="store_true")
    return p


def main() -> None:
    load_dotenv()
    cfg = load_config()
    args = build_parser().parse_args()

    handlers = {
        "backtest": cmd_backtest,
        "paper": cmd_paper,
        "live": cmd_live,
        "status": cmd_status,
        "account": cmd_account,
        "stop": cmd_stop,
        "resume": cmd_resume,
        "report": cmd_report,
    }
    handlers[args.command](args, cfg)


if __name__ == "__main__":
    main()
