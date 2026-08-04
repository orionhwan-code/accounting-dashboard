"""
Mean-reversion strategy (SPY 15m @ 1.5 std, QQQ 15m @ 1.8 std).

Compute a 20-period SMA and standard deviation of close. Go long when price
falls `num_std` below the mean, short when it rises `num_std` above it, and
close when price returns to the mean.

All indicators use only bars up to (and including) the decision bar — never
future bars — so the same code is safe for both backtest and live.
"""
from __future__ import annotations

import pandas as pd

from data import rolling_std, sma

from . import Signal


class MeanReversionStrategy:
    name = "mean_reversion"

    def __init__(self, params: dict):
        self.lookback = int(params.get("lookback", 20))
        self.num_std = float(params.get("num_std", 1.5))

    def min_bars(self) -> int:
        return self.lookback + 1

    def generate(self, symbol: str, bars: pd.DataFrame, position: str | None) -> Signal:
        if len(bars) < self.min_bars():
            return Signal(symbol, "hold", reason="warming up")

        close = bars["close"]
        mean = sma(close, self.lookback)
        std = rolling_std(close, self.lookback)

        price = float(close.iloc[-1])
        mu = float(mean.iloc[-1])
        sd = float(std.iloc[-1])
        if sd == 0 or pd.isna(sd) or pd.isna(mu):
            return Signal(symbol, "hold", reason="no dispersion")

        upper = mu + self.num_std * sd
        lower = mu - self.num_std * sd

        # Exit first: price has reverted back through the mean.
        if position == "long" and price >= mu:
            return Signal(symbol, "close", price=price, reason="reverted to mean")
        if position == "short" and price <= mu:
            return Signal(symbol, "close", price=price, reason="reverted to mean")

        if position is None:
            if price < lower:
                # stop one full band below entry
                return Signal(symbol, "open", side="long", price=price,
                              stop=price - self.num_std * sd,
                              reason=f"{self.num_std} std below mean")
            if price > upper:
                return Signal(symbol, "open", side="short", price=price,
                              stop=price + self.num_std * sd,
                              reason=f"{self.num_std} std above mean")

        return Signal(symbol, "hold", reason="inside band")
