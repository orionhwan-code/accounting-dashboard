"""
Tests for the risk controls: 1% sizing, ATR-driven size, correlation filter,
the 10% drawdown circuit breaker with restart-safe peak persistence, and
live-loop hard/trailing stop enforcement.
"""
import json
import os

import pandas as pd

from main import Engine
from portfolio import Portfolio
from risk.manager import RiskManager


def test_risk_is_exactly_one_percent():
    rm = RiskManager(risk_per_trade=0.01)
    equity = 100_000.0
    entry, stop = 100.0, 95.0  # $5 stop distance
    res = rm.position_size(equity, entry, stop, allow_fractional=True)
    # risk_budget = 1000; qty = 1000/5 = 200; loss at stop = 200*5 = 1000 = 1%
    assert res.ok
    assert abs(res.qty - 200.0) < 1e-9
    loss_at_stop = res.qty * abs(entry - stop)
    assert abs(loss_at_stop - equity * 0.01) < 1e-6


def test_size_scales_inversely_with_volatility():
    """Wider (more volatile) stop => smaller size; dollar risk stays constant."""
    rm = RiskManager(risk_per_trade=0.01)
    equity = 100_000.0
    quiet = rm.position_size(equity, 100.0, 99.0, allow_fractional=True)   # $1 stop
    loud = rm.position_size(equity, 100.0, 90.0, allow_fractional=True)    # $10 stop
    assert quiet.qty > loud.qty
    assert abs(quiet.qty * quiet.stop_distance - loud.qty * loud.stop_distance) < 1e-6


def test_zero_or_negative_stop_distance_is_skipped():
    rm = RiskManager()
    res = rm.position_size(100_000.0, 100.0, 100.0)  # zero distance
    assert not res.ok
    assert res.qty == 0.0


def test_correlation_filter_blocks_btc_long_when_spy_and_qqq_long():
    rm = RiskManager()
    positions = {"SPY": "long", "QQQ": "long"}
    assert rm.correlation_block("BTC/USD", "long", positions) is True
    # not blocked if only one of them is long
    assert rm.correlation_block("BTC/USD", "long", {"SPY": "long"}) is False
    # not blocked for a short BTC
    assert rm.correlation_block("BTC/USD", "short", positions) is False


def test_drawdown_circuit_breaker_triggers_at_ten_percent():
    rm = RiskManager(max_drawdown=0.10)
    assert rm.drawdown_hit(equity=91_000, peak_equity=100_000) is False   # 9%
    assert rm.drawdown_hit(equity=90_000, peak_equity=100_000) is True    # 10%
    assert rm.drawdown_hit(equity=89_000, peak_equity=100_000) is True    # 11%


def test_peak_equity_persists_across_restart(tmp_path):
    state = tmp_path / "state.json"
    pf = Portfolio(100_000.0, state_file=str(state),
                   trades_csv=str(tmp_path / "t.csv"),
                   daily_pnl_csv=str(tmp_path / "d.csv"))
    pf.equity = 120_000.0
    pf.update_peak()
    pf.save_state()

    # New process/object reading the same file must keep the peak (not reset).
    pf2 = Portfolio(100_000.0, state_file=str(state),
                    trades_csv=str(tmp_path / "t.csv"),
                    daily_pnl_csv=str(tmp_path / "d.csv"))
    assert pf2.peak_equity == 120_000.0


# --------------------------------------------------------------------------- #
# Live-loop hard/trailing stop enforcement
# --------------------------------------------------------------------------- #
class _StubResult:
    def __init__(self, submitted, dry_run=False):
        self.submitted = submitted
        self.dry_run = dry_run
        self.detail = "stub"


class _StubBroker:
    """A broker that pretends every order fills, with no network."""
    def __init__(self, submitted=True):
        self._submitted = submitted

    def place_order(self, symbol, side, qty, asset_class="us_equity"):
        return _StubResult(self._submitted, dry_run=not self._submitted)


def _engine(tmp_path, submitted=True):
    cfg = {
        "account": {"starting_equity": 100_000.0},
        "risk": {"risk_per_trade": 0.01, "max_drawdown": 0.10, "atr_period": 14},
        "assets": {
            "BTC/USD": {"strategy": "breakout", "asset_class": "crypto",
                        "timeframe": "1Hour",
                        "params": {"channel": 20, "volume_mult": 1.5,
                                   "atr_stop_mult": 2.0}},
        },
        "correlation_filter": {"enabled": True},
        "files": {"trades_csv": str(tmp_path / "t.csv"),
                  "daily_pnl_csv": str(tmp_path / "d.csv"),
                  "state_file": str(tmp_path / "state.json"),
                  "results_dir": str(tmp_path / "results")},
    }
    eng = Engine(cfg, live_flag=False, dry_run=not submitted)
    eng.broker = _StubBroker(submitted=submitted)
    return eng


def _flat_bars(last_close, n=60, band=1.0):
    """Bars with a constant close but a real high/low band, so ATR > 0
    (a zero-volatility series would make the trailing stop equal the price)."""
    idx = pd.date_range("2025-01-01", periods=n, freq="1h", tz="UTC")
    closes = [last_close] * n
    return pd.DataFrame({
        "open": closes, "high": [last_close + band] * n,
        "low": [last_close - band] * n, "close": closes,
        "volume": [10.0] * n,
    }, index=idx)


def test_live_loop_closes_long_when_price_breaches_stop(tmp_path):
    eng = _engine(tmp_path, submitted=True)
    eng.portfolio.open_position("BTC/USD", "long", qty=1.0, entry=110.0, stop=100.0)
    bars = _flat_bars(95.0)                      # price below the 100 stop
    action = eng._check_stop("BTC/USD", bars, "crypto")
    assert action is not None
    label, placed = action
    assert placed is True and label == "STOP-hit"
    assert "BTC/USD" not in eng.portfolio.positions   # flattened


def test_live_loop_keeps_position_when_stop_not_breached(tmp_path):
    eng = _engine(tmp_path, submitted=True)
    # far-above stop and flat price so the trailing ratchet can't lift it to price
    eng.portfolio.open_position("BTC/USD", "long", qty=1.0, entry=110.0, stop=90.0)
    bars = _flat_bars(111.0)
    action = eng._check_stop("BTC/USD", bars, "crypto")
    assert action is None
    assert "BTC/USD" in eng.portfolio.positions       # still open


def test_trailing_stop_only_ratchets_in_our_favour(tmp_path):
    eng = _engine(tmp_path, submitted=True)
    eng.portfolio.open_position("BTC/USD", "long", qty=1.0, entry=100.0, stop=90.0)
    # a much higher price should lift the long's stop upward (never down)
    eng._check_stop("BTC/USD", _flat_bars(200.0), "crypto")
    lifted = eng.portfolio.positions["BTC/USD"].stop
    assert lifted > 90.0
    # a later lower (but not breaching) price must NOT lower the stop back
    eng._check_stop("BTC/USD", _flat_bars(199.0), "crypto")
    assert eng.portfolio.positions["BTC/USD"].stop >= lifted


def test_dry_run_previews_stop_without_closing(tmp_path):
    eng = _engine(tmp_path, submitted=False)          # dry-run broker
    eng.portfolio.open_position("BTC/USD", "long", qty=1.0, entry=110.0, stop=100.0)
    action = eng._check_stop("BTC/USD", _flat_bars(95.0), "crypto")
    assert action is not None
    label, placed = action
    assert placed is False and label == "STOP-dry"
    assert "BTC/USD" in eng.portfolio.positions       # not actually closed


def test_stopped_state_persists_until_resume(tmp_path):
    state = tmp_path / "state.json"
    pf = Portfolio(100_000.0, state_file=str(state),
                   trades_csv=str(tmp_path / "t.csv"),
                   daily_pnl_csv=str(tmp_path / "d.csv"))
    pf.stop()
    assert pf.is_stopped

    # Restart: still STOPPED.
    pf2 = Portfolio(100_000.0, state_file=str(state),
                    trades_csv=str(tmp_path / "t.csv"),
                    daily_pnl_csv=str(tmp_path / "d.csv"))
    assert pf2.is_stopped
    pf2.resume()
    assert not pf2.is_stopped
