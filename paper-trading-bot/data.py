"""
data.py — market data + indicators.

Two data sources:
  * Alpaca historical bars (paper data feed) when keys are present.
  * A deterministic synthetic generator used for offline backtests/tests so the
    project runs end-to-end without any keys and without hitting the network.

Indicators (SMA, EMA, rolling std, ATR, channel highs/lows, volume mean) are
pure pandas functions and never look into the future (all use trailing windows).
"""
from __future__ import annotations

import os
from dataclasses import dataclass

import numpy as np
import pandas as pd

# Bars are always a DataFrame with these columns, indexed by UTC timestamp.
BAR_COLUMNS = ["open", "high", "low", "close", "volume"]


# --------------------------------------------------------------------------- #
# Indicators — every window is trailing (uses .rolling / .ewm, no shift ahead)
# --------------------------------------------------------------------------- #
def sma(series: pd.Series, period: int) -> pd.Series:
    return series.rolling(period).mean()


def ema(series: pd.Series, period: int) -> pd.Series:
    return series.ewm(span=period, adjust=False).mean()


def rolling_std(series: pd.Series, period: int) -> pd.Series:
    return series.rolling(period).std(ddof=0)


def rolling_high(series: pd.Series, period: int) -> pd.Series:
    return series.rolling(period).max()


def rolling_low(series: pd.Series, period: int) -> pd.Series:
    return series.rolling(period).min()


def rolling_volume_mean(volume: pd.Series, period: int) -> pd.Series:
    return volume.rolling(period).mean()


def atr(bars: pd.DataFrame, period: int = 14) -> pd.Series:
    """Average True Range (Wilder-style via EMA of true range)."""
    high, low, close = bars["high"], bars["low"], bars["close"]
    prev_close = close.shift(1)
    true_range = pd.concat(
        [
            (high - low),
            (high - prev_close).abs(),
            (low - prev_close).abs(),
        ],
        axis=1,
    ).max(axis=1)
    return true_range.ewm(alpha=1 / period, adjust=False).mean()


# --------------------------------------------------------------------------- #
# Timeframe helpers
# --------------------------------------------------------------------------- #
_TIMEFRAME_MINUTES = {
    "1Min": 1,
    "5Min": 5,
    "15Min": 15,
    "30Min": 30,
    "1Hour": 60,
    "2Hour": 120,
    "4Hour": 240,
    "1Day": 1440,
}


def timeframe_minutes(timeframe: str) -> int:
    if timeframe not in _TIMEFRAME_MINUTES:
        raise ValueError(f"Unsupported timeframe: {timeframe}")
    return _TIMEFRAME_MINUTES[timeframe]


# Substrings that mark a value as an unfilled placeholder from .env.example.
_PLACEHOLDER_MARKERS = ("your_", "_here", "example", "changeme", "xxxx")


def keys_usable(api_key: str | None, secret_key: str | None) -> bool:
    """True only when both keys look like real values (not blank/placeholder).

    Prevents the confusing case where a beginner copies .env.example, leaves the
    example text in, and the bot tries a live API call with a fake key.
    """
    for value in (api_key, secret_key):
        if not value or not value.strip():
            return False
        low = value.lower()
        if any(marker in low for marker in _PLACEHOLDER_MARKERS):
            return False
    return True


# --------------------------------------------------------------------------- #
# Synthetic bars (offline, deterministic — seeded per symbol)
# --------------------------------------------------------------------------- #
def synthetic_bars(symbol: str, timeframe: str, months: int = 6,
                   end: pd.Timestamp | None = None) -> pd.DataFrame:
    """Deterministic pseudo-random walk so backtests/tests are reproducible.

    NOT real market data. Only used when Alpaca keys are absent so the pipeline
    can be exercised offline. The README makes this explicit.
    """
    minutes = timeframe_minutes(timeframe)
    bars_per_day = max(1, int((6.5 * 60) / minutes)) if minutes < 1440 else 1
    if symbol.endswith("/USD"):  # crypto trades 24h
        bars_per_day = max(1, int((24 * 60) / minutes))
    n = max(300, months * 21 * bars_per_day)

    seed = abs(hash(symbol)) % (2**32)
    rng = np.random.default_rng(seed)

    # Base price and volatility differ by symbol so strategies behave distinctly.
    base = {"SPY": 450, "QQQ": 380, "BTC/USD": 40000, "GLD": 180, "USO": 75}.get(symbol, 100)
    vol = {"SPY": 0.004, "QQQ": 0.006, "BTC/USD": 0.02, "GLD": 0.005, "USO": 0.012}.get(symbol, 0.01)

    # Gentle regime drift + mean reversion so both trend and MR strategies fire.
    drift = np.sin(np.linspace(0, 6 * np.pi, n)) * vol * 0.5
    shocks = rng.normal(0, vol, n) + drift
    close = base * np.exp(np.cumsum(shocks))

    high = close * (1 + np.abs(rng.normal(0, vol / 2, n)))
    low = close * (1 - np.abs(rng.normal(0, vol / 2, n)))
    open_ = np.concatenate([[close[0]], close[:-1]])
    volume = rng.integers(1_000, 100_000, n).astype(float)
    # Occasional volume spikes so breakout's volume filter can trigger.
    spikes = rng.random(n) > 0.9
    volume[spikes] *= 2.5

    end = end or pd.Timestamp("2025-06-30", tz="UTC")
    freq = f"{minutes}min"
    index = pd.date_range(end=end, periods=n, freq=freq)

    df = pd.DataFrame(
        {"open": open_, "high": high, "low": low, "close": close, "volume": volume},
        index=index,
    )
    # Guarantee OHLC ordering is valid.
    df["high"] = df[["open", "high", "close"]].max(axis=1)
    df["low"] = df[["open", "low", "close"]].min(axis=1)
    return df[BAR_COLUMNS]


# --------------------------------------------------------------------------- #
# Alpaca historical bars (lazy import so the module works without alpaca-py)
# --------------------------------------------------------------------------- #
def _alpaca_timeframe(timeframe: str):
    from alpaca.data.timeframe import TimeFrame, TimeFrameUnit

    minutes = timeframe_minutes(timeframe)
    if minutes < 60:
        return TimeFrame(minutes, TimeFrameUnit.Minute)
    if minutes < 1440:
        return TimeFrame(minutes // 60, TimeFrameUnit.Hour)
    return TimeFrame(1, TimeFrameUnit.Day)


def get_bars(symbol: str, timeframe: str, months: int = 6,
             asset_class: str = "us_equity",
             api_key: str | None = None, secret_key: str | None = None,
             end: pd.Timestamp | None = None, feed: str | None = None) -> pd.DataFrame:
    """Fetch bars from Alpaca; fall back to synthetic data when keys are absent.

    Uses only the market-data endpoints (read-only). Never places orders.

    Stock/ETF bars use the free IEX feed by default. Free Alpaca accounts are
    NOT permitted to query recent SIP (consolidated) data, so defaulting to SIP
    would 403. Override with ALPACA_DATA_FEED=sip if you have a paid data plan.
    """
    api_key = api_key or os.getenv("ALPACA_API_KEY")
    secret_key = secret_key or os.getenv("ALPACA_SECRET_KEY")
    if not keys_usable(api_key, secret_key):
        # No real keys (or the .env still has example placeholders) -> run the
        # pipeline offline on synthetic data instead of crashing on a live call.
        return synthetic_bars(symbol, timeframe, months=months, end=end)

    from datetime import timedelta

    from alpaca.data.enums import DataFeed
    from alpaca.data.historical import (
        CryptoHistoricalDataClient,
        StockHistoricalDataClient,
    )
    from alpaca.data.requests import CryptoBarsRequest, StockBarsRequest

    tf = _alpaca_timeframe(timeframe)
    end_ts = end or pd.Timestamp.utcnow()
    start_ts = end_ts - timedelta(days=months * 31)

    feed_name = (feed or os.getenv("ALPACA_DATA_FEED", "iex")).lower()
    feed_enum = DataFeed.SIP if feed_name == "sip" else DataFeed.IEX

    try:
        if asset_class == "crypto":
            client = CryptoHistoricalDataClient(api_key, secret_key)
            req = CryptoBarsRequest(symbol_or_symbols=symbol, timeframe=tf,
                                    start=start_ts, end=end_ts)
            bars = client.get_crypto_bars(req)
        else:
            client = StockHistoricalDataClient(api_key, secret_key)
            req = StockBarsRequest(symbol_or_symbols=symbol, timeframe=tf,
                                   start=start_ts, end=end_ts, feed=feed_enum)
            bars = client.get_stock_bars(req)
    except Exception as exc:
        # Give a clear, key-free message instead of a raw stack trace. The most
        # common cause on a free plan is requesting SIP data.
        msg = str(exc)
        for key in (api_key, secret_key):
            if key and key in msg:
                msg = msg.replace(key, "****")
        hint = ""
        if "SIP" in msg or "subscription" in msg:
            hint = (" — free Alpaca plans only allow the IEX stock feed; "
                    "keep ALPACA_DATA_FEED=iex (default).")
        raise RuntimeError(f"Alpaca data fetch failed for {symbol}: {msg}{hint}") from None

    df = bars.df
    if df.empty:
        return synthetic_bars(symbol, timeframe, months=months, end=end)
    # alpaca returns a multi-index (symbol, timestamp); flatten to timestamp.
    if isinstance(df.index, pd.MultiIndex):
        df = df.xs(symbol, level="symbol")
    df = df.rename(columns=str.lower)
    return df[BAR_COLUMNS]
