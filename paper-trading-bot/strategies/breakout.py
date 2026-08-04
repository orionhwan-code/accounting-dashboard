"""
Breakout strategy (BTC/USD 1h).

Track the 20-period highest high and lowest low. Go long when price breaks the
20-period high AND volume >= 1.5x the 20-period average volume. Close/short when
price breaks the 20-period low on the same volume condition. A 2x ATR trailing
stop rides the position.

The channel high/low used for the breakout test are computed on bars strictly
BEFORE the current bar (shift(1)) so a bar cannot "break out" of its own high.
"""
from __future__ import annotations

import pandas as pd

from data import atr, rolling_high, rolling_low, rolling_volume_mean

from . import Signal


class BreakoutStrategy:
    name = "breakout"

    def __init__(self, params: dict):
        self.channel = int(params.get("channel", 20))
        self.volume_mult = float(params.get("volume_mult", 1.5))
        self.atr_stop_mult = float(params.get("atr_stop_mult", 2.0))
        self.atr_period = int(params.get("atr_period", 14))

    def min_bars(self) -> int:
        return max(self.channel, self.atr_period) + 2

    def generate(self, symbol: str, bars: pd.DataFrame, position: str | None) -> Signal:
        if len(bars) < self.min_bars():
            return Signal(symbol, "hold", reason="warming up")

        # Channel from PRIOR bars only (shifted) to avoid self-reference.
        prior_high = rolling_high(bars["high"], self.channel).shift(1)
        prior_low = rolling_low(bars["low"], self.channel).shift(1)
        vol_mean = rolling_volume_mean(bars["volume"], self.channel).shift(1)
        atr_series = atr(bars, self.atr_period)

        price = float(bars["close"].iloc[-1])
        hi = float(prior_high.iloc[-1])
        lo = float(prior_low.iloc[-1])
        vavg = float(vol_mean.iloc[-1])
        vnow = float(bars["volume"].iloc[-1])
        a = float(atr_series.iloc[-1])
        if any(pd.isna(x) for x in (hi, lo, vavg, a)):
            return Signal(symbol, "hold", reason="warming up")

        volume_ok = vnow >= self.volume_mult * vavg

        # Exit / reverse on a low break.
        if position == "long" and price < lo and volume_ok:
            return Signal(symbol, "close", price=price, reason="broke channel low")

        if position is None and volume_ok:
            if price > hi:
                return Signal(symbol, "open", side="long", price=price,
                              stop=price - self.atr_stop_mult * a,
                              reason="broke channel high on volume")
            if price < lo:
                return Signal(symbol, "open", side="short", price=price,
                              stop=price + self.atr_stop_mult * a,
                              reason="broke channel low on volume")

        return Signal(symbol, "hold", reason="inside channel")

    def trailing_stop(self, side: str, price: float, atr_value: float) -> float:
        """2x ATR trailing stop level for an open position."""
        if side == "long":
            return price - self.atr_stop_mult * atr_value
        return price + self.atr_stop_mult * atr_value
