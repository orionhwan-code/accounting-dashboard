"""
The most important safety test: real money requires ALL THREE locks.

    1) ALPACA_PAPER=false
    2) ALPACA_LIVE_CONFIRM=I_UNDERSTAND_REAL_MONEY
    3) the --live intent (live_flag=True)

If any single lock is missing, resolve_mode MUST downgrade to paper (and point at
the paper endpoint). Only all three together open the live path.
"""
import itertools

from broker import (
    LIVE_ENDPOINT,
    PAPER_ENDPOINT,
    LIVE_CONFIRM_PHRASE,
    resolve_mode,
)

FULL_ENV = {"ALPACA_PAPER": "false", "ALPACA_LIVE_CONFIRM": LIVE_CONFIRM_PHRASE}


def test_all_three_locks_open_live():
    decision = resolve_mode(FULL_ENV, live_flag=True)
    assert decision.mode == "live"
    assert decision.is_live is True
    assert decision.endpoint == LIVE_ENDPOINT
    assert decision.missing_locks == []


def test_no_env_at_all_defaults_to_paper():
    decision = resolve_mode({}, live_flag=False)
    assert decision.mode == "paper"
    assert decision.endpoint == PAPER_ENDPOINT


def test_missing_flag_downgrades_to_paper():
    decision = resolve_mode(FULL_ENV, live_flag=False)
    assert decision.mode == "paper"
    assert decision.endpoint == PAPER_ENDPOINT
    assert "--live flag" in decision.missing_locks


def test_missing_confirm_downgrades_to_paper():
    env = {"ALPACA_PAPER": "false"}
    decision = resolve_mode(env, live_flag=True)
    assert decision.mode == "paper"
    assert any("ALPACA_LIVE_CONFIRM" in m for m in decision.missing_locks)


def test_missing_paper_false_downgrades_to_paper():
    env = {"ALPACA_LIVE_CONFIRM": LIVE_CONFIRM_PHRASE}  # ALPACA_PAPER defaults true
    decision = resolve_mode(env, live_flag=True)
    assert decision.mode == "paper"
    assert "ALPACA_PAPER=false" in decision.missing_locks


def test_wrong_confirm_phrase_downgrades_to_paper():
    env = {"ALPACA_PAPER": "false", "ALPACA_LIVE_CONFIRM": "yes please"}
    decision = resolve_mode(env, live_flag=True)
    assert decision.mode == "paper"


def test_every_partial_combination_stays_paper():
    """Exhaustive: any strict subset of the three locks => paper."""
    conditions = ["paper_false", "confirm", "flag"]
    for r in range(len(conditions)):          # subsets of size 0,1,2 (never all 3)
        for combo in itertools.combinations(conditions, r):
            env = {}
            if "paper_false" in combo:
                env["ALPACA_PAPER"] = "false"
            if "confirm" in combo:
                env["ALPACA_LIVE_CONFIRM"] = LIVE_CONFIRM_PHRASE
            flag = "flag" in combo
            decision = resolve_mode(env, live_flag=flag)
            assert decision.mode == "paper", f"combo {combo} unexpectedly went live"
            assert decision.endpoint == PAPER_ENDPOINT
