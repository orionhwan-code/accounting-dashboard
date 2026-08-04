"""
broker.py — endpoint selection, the real-money triple lock, and order routing.

SAFETY DESIGN
=============
* Default is ALWAYS paper. With no environment variables at all, `resolve_mode`
  returns "paper" and the paper endpoint (paper-api.alpaca.markets).
* Real money requires THREE things at once:
      1) ALPACA_PAPER=false
      2) ALPACA_LIVE_CONFIRM=I_UNDERSTAND_REAL_MONEY
      3) the --live flag passed on the command line (live_flag=True)
  If any one is missing, `resolve_mode` DOWNGRADES to paper and reports which
  locks were missing. There is exactly one place ("live") that returns live and
  it requires all three.
* API keys/secrets are read only from the environment and are never logged,
  printed, or included in exceptions — `mask_secret` guarantees this.
* `place_order` refuses to send anything in dry-run mode.
"""
from __future__ import annotations

import os
from dataclasses import dataclass, field

PAPER_ENDPOINT = "https://paper-api.alpaca.markets"
LIVE_ENDPOINT = "https://api.alpaca.markets"
LIVE_CONFIRM_PHRASE = "I_UNDERSTAND_REAL_MONEY"


@dataclass
class ModeDecision:
    mode: str                       # "paper" | "live"
    endpoint: str
    missing_locks: list = field(default_factory=list)
    reason: str = ""

    @property
    def is_live(self) -> bool:
        return self.mode == "live"


def resolve_mode(env: dict | None = None, live_flag: bool = False) -> ModeDecision:
    """The single source of truth for paper-vs-live.

    Live is returned ONLY when all three locks are satisfied. Anything else is a
    paper decision that records which locks were missing.
    """
    env = os.environ if env is None else env

    paper_value = str(env.get("ALPACA_PAPER", "true")).strip().lower()
    confirm_value = str(env.get("ALPACA_LIVE_CONFIRM", "")).strip()

    lock_paper_false = paper_value == "false"
    lock_confirm = confirm_value == LIVE_CONFIRM_PHRASE
    lock_flag = bool(live_flag)

    if lock_paper_false and lock_confirm and lock_flag:
        return ModeDecision(
            mode="live",
            endpoint=LIVE_ENDPOINT,
            missing_locks=[],
            reason="All three real-money locks satisfied.",
        )

    missing = []
    if not lock_paper_false:
        missing.append("ALPACA_PAPER=false")
    if not lock_confirm:
        missing.append(f"ALPACA_LIVE_CONFIRM={LIVE_CONFIRM_PHRASE}")
    if not lock_flag:
        missing.append("--live flag")

    reason = (
        "Defaulting to PAPER (no live locks set)."
        if len(missing) == 3
        else "Downgraded to PAPER; missing locks: " + ", ".join(missing)
    )
    return ModeDecision(mode="paper", endpoint=PAPER_ENDPOINT,
                        missing_locks=missing, reason=reason)


def mask_secret(value: str | None) -> str:
    """Render a key/secret safe for logs: only presence + last 4 chars."""
    if not value:
        return "<missing>"
    if len(value) <= 4:
        return "****"
    return "****" + value[-4:]


@dataclass
class OrderResult:
    submitted: bool
    symbol: str
    side: str
    qty: float
    mode: str
    dry_run: bool
    detail: str = ""
    order_id: str | None = None


class Broker:
    """Thin wrapper over Alpaca's TradingClient with hard safety rails.

    The Alpaca client is imported lazily and only constructed when real keys are
    present, so the module (and every test) imports fine without alpaca-py.
    """

    def __init__(self, decision: ModeDecision, dry_run: bool = True,
                 api_key: str | None = None, secret_key: str | None = None):
        self.decision = decision
        self.dry_run = dry_run
        self._api_key = api_key or os.getenv("ALPACA_API_KEY")
        self._secret_key = secret_key or os.getenv("ALPACA_SECRET_KEY")
        self._client = None

    # --- connection ------------------------------------------------------ #
    def _connect(self):
        if self._client is not None:
            return self._client
        from data import keys_usable

        if not keys_usable(self._api_key, self._secret_key):
            raise RuntimeError(
                "Alpaca keys missing or still set to the .env.example "
                "placeholder. Paste your real PAPER keys into .env "
                "(ALPACA_API_KEY / ALPACA_SECRET_KEY)."
            )
        from alpaca.trading.client import TradingClient

        # paper=True guarantees the paper endpoint even if a key were mismatched.
        self._client = TradingClient(
            self._api_key, self._secret_key, paper=not self.decision.is_live
        )
        return self._client

    def get_account(self):
        """Read-only account fetch. Returns None in offline/dry contexts."""
        try:
            return self._connect().get_account()
        except Exception as exc:  # never leak secrets in the message
            raise RuntimeError(f"Account fetch failed: {_safe(exc)}") from None

    def get_equity(self, fallback: float) -> float:
        try:
            acct = self.get_account()
            return float(acct.equity) if acct else fallback
        except Exception:
            return fallback

    def list_positions(self):
        try:
            return self._connect().get_all_positions()
        except Exception:
            return []

    # --- market checks --------------------------------------------------- #
    def is_market_open(self, asset_class: str = "us_equity") -> bool:
        """Crypto trades 24/7; equities only during US market hours."""
        if asset_class == "crypto":
            return True
        try:
            clock = self._connect().get_clock()
            return bool(clock.is_open)
        except Exception:
            # If we cannot verify, be conservative and treat as closed.
            return False

    # --- order routing --------------------------------------------------- #
    def place_order(self, symbol: str, side: str, qty: float,
                    asset_class: str = "us_equity") -> OrderResult:
        """Submit a market order — unless dry-run, which blocks it here.

        Pre-trade checks (market open, positive qty) happen before any network
        call. Secrets never appear in the returned detail.
        """
        if qty <= 0:
            return OrderResult(False, symbol, side, qty, self.decision.mode,
                               self.dry_run, "skipped: non-positive qty")

        if self.dry_run:
            return OrderResult(False, symbol, side, qty, self.decision.mode,
                               True, "DRY-RUN: order not sent (preview only)")

        if not self.is_market_open(asset_class):
            return OrderResult(False, symbol, side, qty, self.decision.mode,
                               False, "skipped: market closed for this asset")

        from alpaca.trading.enums import OrderSide, TimeInForce
        from alpaca.trading.requests import MarketOrderRequest

        order_side = OrderSide.BUY if side in ("buy", "long") else OrderSide.SELL
        tif = TimeInForce.GTC if asset_class == "crypto" else TimeInForce.DAY
        req = MarketOrderRequest(symbol=symbol, qty=qty, side=order_side,
                                 time_in_force=tif)
        try:
            order = self._connect().submit_order(req)
        except Exception as exc:
            return OrderResult(False, symbol, side, qty, self.decision.mode,
                               False, f"rejected: {_safe(exc)}")
        return OrderResult(True, symbol, side, qty, self.decision.mode, False,
                           "submitted", order_id=str(getattr(order, "id", "")))

    def cancel_all(self) -> None:
        if self.dry_run:
            return
        try:
            self._connect().cancel_orders()
        except Exception:
            pass

    def close_all_positions(self) -> None:
        if self.dry_run:
            return
        try:
            self._connect().close_all_positions(cancel_orders=True)
        except Exception:
            pass


def _safe(exc: Exception) -> str:
    """Scrub anything that looks like a key from an exception string."""
    msg = str(exc)
    for key in (os.getenv("ALPACA_API_KEY"), os.getenv("ALPACA_SECRET_KEY")):
        if key and key in msg:
            msg = msg.replace(key, mask_secret(key))
    return msg
