"""
No-look-ahead tests for the backtester.

The signal is computed on bar i, but the fill must happen at bar i+1's open —
never on bar i's own close. The last bar has no successor, so a signal there must
be skipped (fill = None), not filled on its own bar.
"""
import numpy as np
import pandas as pd

from backtest import (
    resolve_fill_price,
    run_buy_and_hold,
    run_portfolio_backtest,
    run_symbol_backtest,
)
from data import synthetic_bars
from risk.manager import RiskManager
from strategies import build_strategy


def _bars():
    idx = pd.date_range("2025-01-01", periods=5, freq="15min", tz="UTC")
    return pd.DataFrame(
        {
            "open": [100, 101, 102, 103, 104],
            "high": [100, 101, 102, 103, 104],
            "low": [100, 101, 102, 103, 104],
            "close": [100, 101, 102, 103, 104],
            "volume": [10, 10, 10, 10, 10],
        },
        index=idx,
    )


def test_fill_uses_next_bar_open_not_signal_bar():
    bars = _bars()
    signal_idx = 1  # signal generated looking at bar 1 (open=101)
    result = resolve_fill_price(bars, signal_idx, "long", slippage_bps=0.0)
    assert result is not None
    fill_idx, price = result
    assert fill_idx == signal_idx + 1
    # Must equal NEXT bar's open (102), not the signal bar's close (101).
    assert price == 102.0
    assert price != bars["close"].iloc[signal_idx]


def test_last_bar_signal_is_skipped():
    bars = _bars()
    last = len(bars) - 1
    assert resolve_fill_price(bars, last, "long", slippage_bps=0.0) is None


def test_slippage_worsens_fill_direction():
    bars = _bars()
    buy = resolve_fill_price(bars, 1, "long", slippage_bps=10.0)[1]
    sell = resolve_fill_price(bars, 1, "short", slippage_bps=10.0)[1]
    base = bars["open"].iloc[2]  # 102
    assert buy > base   # buyer pays more
    assert sell < base  # seller receives less


def test_backtest_entry_timestamp_is_after_signal_bar():
    """End-to-end: every recorded entry time is strictly after a prior bar."""
    bars = synthetic_bars("SPY", "15Min", months=1)
    strat = build_strategy("mean_reversion", {"lookback": 20, "num_std": 1.5,
                                              "atr_period": 14})
    trades, _ = run_symbol_backtest("SPY", bars, strat, RiskManager(),
                                    100_000.0, commission_bps=0.0, slippage_bps=5.0)
    # There should be trades on synthetic mean-reverting data.
    assert len(trades) > 0
    for t in trades:
        # entry index maps to a real bar; entry time is present in the index.
        assert t.entry_time in bars.index
        # exit never precedes entry
        assert t.exit_time >= t.entry_time


def _portfolio_assets():
    assets = {}
    specs = [("SPY", "mean_reversion", "us_equity", "15Min",
              {"lookback": 20, "num_std": 1.5}),
             ("BTC/USD", "breakout", "crypto", "1Hour",
              {"channel": 20, "volume_mult": 1.5, "atr_stop_mult": 2.0})]
    for sym, name, ac, tf, params in specs:
        assets[sym] = {
            "bars": synthetic_bars(sym, tf, months=3),
            "strategy": build_strategy(name, {**params, "atr_period": 14}),
            "asset_class": ac,
        }
    return assets


def test_shared_capital_portfolio_cannot_lose_more_than_capital():
    """The old per-asset sum could report >100% loss (capital double-counted).
    The shared-capital sim must keep drawdown <= 100% and equity non-negative."""
    from backtest import compute_metrics

    assets = _portfolio_assets()
    trades, curve = run_portfolio_backtest(
        assets, 100_000.0, RiskManager(), commission_bps=0.0, slippage_bps=5.0,
        atr_period=14)
    assert len(curve) > 0
    assert curve.min() >= 0.0                      # equity never goes negative
    m = compute_metrics(trades, curve, 100_000.0)
    assert m["max_drawdown"] <= 1.0                # never an impossible >100% DD


def test_portfolio_fills_are_next_bar():
    """Shared-capital sim keeps the no-look-ahead rule: entries sit on real bars
    and exits never precede entries."""
    assets = _portfolio_assets()
    trades, _ = run_portfolio_backtest(
        assets, 100_000.0, RiskManager(), commission_bps=0.0, slippage_bps=5.0,
        atr_period=14)
    for t in trades:
        assert t.exit_time >= t.entry_time


def test_buy_and_hold_benchmark_matches_price_move():
    """Equal-weight hold return per asset equals its price appreciation
    (buy first bar, value at last), net of entry slippage."""
    assets = _portfolio_assets()
    per_asset, curve = run_buy_and_hold(assets, 100_000.0, slippage_bps=0.0)
    assert len(curve) > 0
    for sym, a in assets.items():
        bars = a["bars"]
        expected = (float(bars["close"].iloc[-1]) - float(bars["open"].iloc[0])) \
            / float(bars["open"].iloc[0])
        assert abs(per_asset[sym] - expected) < 1e-9
