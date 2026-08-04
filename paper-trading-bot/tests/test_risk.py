"""
Tests for the risk controls: 1% sizing, ATR-driven size, correlation filter,
and the 10% drawdown circuit breaker with restart-safe peak persistence.
"""
import json
import os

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
