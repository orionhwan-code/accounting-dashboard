"""Trading strategies and the shared Signal type they all return."""
from __future__ import annotations

from dataclasses import dataclass


@dataclass
class Signal:
    """A single strategy decision for one asset on one bar.

    action:
        "open"  -> open a new position in `side`
        "close" -> flatten the current position
        "hold"  -> do nothing
    side:  "long" or "short" (only meaningful when action == "open")
    price: reference price (the signal bar's close) used for logging/sizing
    stop:  hard-stop price used to size the position (risk distance)
    """
    symbol: str
    action: str = "hold"
    side: str | None = None
    price: float = 0.0
    stop: float | None = None
    reason: str = ""


def build_strategy(name: str, params: dict):
    """Factory: map a config strategy name to its implementation."""
    from .breakout import BreakoutStrategy
    from .mean_reversion import MeanReversionStrategy
    from .trend_following import TrendFollowingStrategy

    registry = {
        "mean_reversion": MeanReversionStrategy,
        "breakout": BreakoutStrategy,
        "trend_following": TrendFollowingStrategy,
    }
    if name not in registry:
        raise ValueError(f"Unknown strategy: {name}")
    return registry[name](params)
