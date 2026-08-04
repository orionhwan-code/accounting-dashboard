"""
risk/manager.py — the non-negotiable risk controls.

Five rules, in this order of importance:
  1. Per-trade risk capped at 1% of current equity. Quantity is DERIVED from the
     stop distance (stop sets size, never the other way around). If the stop
     distance is <= 0 the order is skipped.
  2. ATR-based sizing: because size = risk_budget / stop_distance and the stop is
     an ATR multiple, quiet assets get larger positions and volatile assets get
     smaller ones — the dollar risk stays constant.
  3. Correlation filter: if SPY and QQQ are both long, block a new BTC/USD long.
  4. Hard stop, no exceptions: every position carries the stop it was opened with.
  5. Max-drawdown circuit breaker: 10% below peak equity halts new orders.
"""
from __future__ import annotations

from dataclasses import dataclass


@dataclass
class SizingResult:
    qty: float
    risk_amount: float
    stop_distance: float
    ok: bool
    reason: str = ""


class RiskManager:
    def __init__(self, risk_per_trade: float = 0.01, max_drawdown: float = 0.10):
        self.risk_per_trade = float(risk_per_trade)
        self.max_drawdown = float(max_drawdown)

    # --- Rule 1 & 2: position sizing ------------------------------------- #
    def position_size(self, equity: float, entry: float, stop: float,
                      allow_fractional: bool = False) -> SizingResult:
        """Quantity such that hitting the stop loses exactly risk_per_trade.

        qty = (equity * risk_per_trade) / |entry - stop|
        Skips (qty=0) when the stop distance is <= 0.
        """
        risk_amount = equity * self.risk_per_trade
        stop_distance = abs(entry - stop)
        if stop_distance <= 0:
            return SizingResult(0.0, risk_amount, stop_distance, False,
                                "stop distance <= 0")
        qty = risk_amount / stop_distance
        if not allow_fractional:
            qty = float(int(qty))  # whole shares for equities/ETFs
        if qty <= 0:
            return SizingResult(0.0, risk_amount, stop_distance, False,
                                "sized below 1 unit")
        return SizingResult(qty, risk_amount, stop_distance, True, "ok")

    # --- Rule 3: correlation filter -------------------------------------- #
    @staticmethod
    def correlation_block(symbol: str, side: str, positions: dict) -> bool:
        """True if this new order should be blocked by the correlation filter.

        `positions` maps symbol -> side ("long"/"short").
        """
        if symbol == "BTC/USD" and side == "long":
            if positions.get("SPY") == "long" and positions.get("QQQ") == "long":
                return True
        return False

    # --- Rule 5: drawdown circuit breaker -------------------------------- #
    def drawdown_hit(self, equity: float, peak_equity: float) -> bool:
        if peak_equity <= 0:
            return False
        drawdown = (peak_equity - equity) / peak_equity
        return drawdown >= self.max_drawdown

    def drawdown_pct(self, equity: float, peak_equity: float) -> float:
        if peak_equity <= 0:
            return 0.0
        return (peak_equity - equity) / peak_equity

    def max_loss_per_trade(self, equity: float) -> float:
        """Dollar amount risked on a single trade at current equity."""
        return equity * self.risk_per_trade
