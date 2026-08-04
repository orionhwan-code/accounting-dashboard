"""
Trend-following strategy (GLD & USO 4h — commodity ETF proxies, not futures).

Compute the 50- and 200-period EMAs. A bullish crossover (50 EMA crossing ABOVE
the 200 EMA) opens a long; a bearish crossover (50 crossing BELOW 200) closes
the long (or opens a short). A 3x ATR trailing stop rides the position.

The crossover is detected between the two most recent completed bars, so it is
purely a trailing-window computation with no look-ahead.
"""
from __future__ import annotations

import pandas as pd

from data import atr, ema

from . import Signal


class TrendFollowingStrategy:
    name = "trend_following"

    def __init__(self, params: dict):
        self.fast = int(params.get("fast_ema", 50))
        self.slow = int(params.get("slow_ema", 200))
        self.atr_stop_mult = float(params.get("atr_stop_mult", 3.0))
        self.atr_period = int(params.get("atr_period", 14))

    def min_bars(self) -> int:
        return self.slow + 2

    def generate(self, symbol: str, bars: pd.DataFrame, position: str | None) -> Signal:
        if len(bars) < self.min_bars():
            return Signal(symbol, "hold", reason="warming up")

        fast = ema(bars["close"], self.fast)
        slow = ema(bars["close"], self.slow)
        atr_series = atr(bars, self.atr_period)

        price = float(bars["close"].iloc[-1])
        a = float(atr_series.iloc[-1])
        fast_now, fast_prev = float(fast.iloc[-1]), float(fast.iloc[-2])
        slow_now, slow_prev = float(slow.iloc[-1]), float(slow.iloc[-2])
        if any(pd.isna(x) for x in (fast_now, slow_now, a)):
            return Signal(symbol, "hold", reason="warming up")

        crossed_up = fast_prev <= slow_prev and fast_now > slow_now
        crossed_down = fast_prev >= slow_prev and fast_now < slow_now

        if position == "long" and crossed_down:
            return Signal(symbol, "close", price=price, reason="50/200 bearish cross")

        if position is None:
            if crossed_up:
                return Signal(symbol, "open", side="long", price=price,
                              stop=price - self.atr_stop_mult * a,
                              reason="50/200 bullish cross")
            if crossed_down:
                return Signal(symbol, "open", side="short", price=price,
                              stop=price + self.atr_stop_mult * a,
                              reason="50/200 bearish cross")

        return Signal(symbol, "hold", reason="no cross")

    def trailing_stop(self, side: str, price: float, atr_value: float) -> float:
        if side == "long":
            return price - self.atr_stop_mult * atr_value
        return price + self.atr_stop_mult * atr_value
