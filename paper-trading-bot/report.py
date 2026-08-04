"""
report.py — morning & evening briefings, delivered to Telegram.

Telegram sending is dry-run by default: with TELEGRAM_DRY_RUN=true (or no token)
it only prints a console preview instead of calling the network. Real sending
happens only when TELEGRAM_DRY_RUN=false and a token + chat id are present.

Numbers come from trades.csv / daily_pnl.csv / state.json — nothing is invented.
Each briefing is capped at ~200 words.
"""
from __future__ import annotations

import argparse
import os

import yaml
from dotenv import load_dotenv


def _load_cfg() -> dict:
    with open("config.yaml") as fh:
        return yaml.safe_load(fh)


def _read_state(state_file: str) -> dict:
    import json
    if not os.path.exists(state_file):
        return {}
    with open(state_file) as fh:
        return json.load(fh)


def _read_trades(path: str):
    import csv
    if not os.path.exists(path):
        return []
    with open(path) as fh:
        return list(csv.DictReader(fh))


def _today_str() -> str:
    from datetime import datetime, timezone
    return datetime.now(timezone.utc).strftime("%Y-%m-%d")


def _cap_words(text: str, max_words: int) -> str:
    words = text.split()
    if len(words) <= max_words:
        return text
    return " ".join(words[:max_words]) + " …"


# --------------------------------------------------------------------------- #
# Briefing builders
# --------------------------------------------------------------------------- #
def build_morning(cfg: dict) -> str:
    files = cfg["files"]
    state = _read_state(files["state_file"])
    trades = _read_trades(files["trades_csv"])
    equity = float(state.get("equity", cfg["account"]["starting_equity"]))
    peak = float(state.get("peak_equity", equity))
    positions = state.get("positions", {})
    drawdown = (peak - equity) / peak if peak else 0.0

    yday = _today_str()
    yday_pnl = sum(float(t["pnl"]) for t in trades if t.get("time", "").startswith(yday))
    last7 = trades[-20:]
    wins = sum(1 for t in last7 if float(t["pnl"]) > 0)
    win_rate = (wins / len(last7) * 100) if last7 else 0.0

    lines = ["🌅 MORNING BRIEFING", ""]
    if positions:
        lines.append("Open positions:")
        for sym, p in positions.items():
            lines.append(f"  • {sym} {p['side']} x{p['qty']:g} @ {p['entry']:.2f} "
                         f"(stop {p['stop']:.2f})")
    else:
        lines.append("Open positions: none")
    lines += [
        "",
        f"Yesterday P&L: ${yday_pnl:,.2f}",
        f"Recent win rate (last {len(last7)} trades): {win_rate:.0f}%",
        f"Equity: ${equity:,.2f} | Peak: ${peak:,.2f} | Drawdown: {drawdown*100:.1f}%",
    ]
    flags = []
    if drawdown > 0.05:
        flags.append("drawdown > 5% of peak")
    if positions.get("SPY", {}).get("side") == "long" and \
       positions.get("QQQ", {}).get("side") == "long":
        flags.append("SPY+QQQ both long — correlation filter active for BTC")
    if state.get("state") == "STOPPED":
        flags.append("BOT IS STOPPED (drawdown halt) — needs manual resume")
    lines.append("Risk flags: " + ("; ".join(flags) if flags else "none"))

    return _cap_words("\n".join(lines), cfg["reports"]["max_words"])


def build_evening(cfg: dict) -> str:
    files = cfg["files"]
    state = _read_state(files["state_file"])
    trades = _read_trades(files["trades_csv"])
    equity = float(state.get("equity", cfg["account"]["starting_equity"]))
    start_equity = cfg["account"]["starting_equity"]

    today = _today_str()
    todays = [t for t in trades if t.get("time", "").startswith(today)]
    day_pnl = sum(float(t["pnl"]) for t in todays)
    day_pct = day_pnl / equity * 100 if equity else 0.0

    lines = ["🌙 EVENING REPORT", ""]
    lines.append(f"Fills today: {len(todays)}")
    if todays:
        syms = {}
        for t in todays:
            syms[t["symbol"]] = syms.get(t["symbol"], 0) + 1
        lines.append("  by asset: " + ", ".join(f"{k}×{v}" for k, v in syms.items()))
        best = max(todays, key=lambda t: float(t["pnl"]))
        worst = min(todays, key=lambda t: float(t["pnl"]))
        lines.append(f"Best:  {best['symbol']} {best['side']} ${float(best['pnl']):,.2f}")
        lines.append(f"Worst: {worst['symbol']} {worst['side']} ${float(worst['pnl']):,.2f}")
    lines += [
        f"Today P&L: ${day_pnl:,.2f} ({day_pct:+.2f}% of equity)",
        f"Current equity: ${equity:,.2f} "
        f"(since start: {(equity - start_equity)/start_equity*100:+.1f}%)",
    ]
    # vs backtest expectation (read metrics if present)
    metrics_path = os.path.join(files["results_dir"], "metrics.csv")
    if os.path.exists(metrics_path):
        lines.append("Tracking vs backtest: see results/metrics.csv (PORTFOLIO row)")
    else:
        lines.append("Tracking vs backtest: run a backtest to compare")
    return _cap_words("\n".join(lines), cfg["reports"]["max_words"])


# --------------------------------------------------------------------------- #
# Telegram delivery (dry-run by default)
# --------------------------------------------------------------------------- #
def send_telegram(text: str, force_dry_run: bool = False) -> None:
    dry = force_dry_run or str(os.getenv("TELEGRAM_DRY_RUN", "true")).lower() != "false"
    token = os.getenv("TELEGRAM_BOT_TOKEN")
    chat_id = os.getenv("TELEGRAM_CHAT_ID")

    if dry or not token or not chat_id:
        reason = "TELEGRAM_DRY_RUN" if dry else "no token/chat id"
        print(f"\n----- TELEGRAM PREVIEW ({reason}) -----")
        print(text)
        print("----- (not sent) -----\n")
        return

    import urllib.parse
    import urllib.request

    url = f"https://api.telegram.org/bot{token}/sendMessage"
    data = urllib.parse.urlencode({"chat_id": chat_id, "text": text}).encode()
    try:
        with urllib.request.urlopen(url, data=data, timeout=15) as resp:
            resp.read()
        print("Telegram message sent.")
    except Exception as exc:
        # Never print the token, even on failure.
        print(f"Telegram send failed: {type(exc).__name__}")


def main() -> None:
    load_dotenv()
    ap = argparse.ArgumentParser(description="Morning/evening briefings")
    ap.add_argument("kind", choices=["morning", "evening"])
    ap.add_argument("--dry-run", action="store_true",
                    help="force console preview only, never send")
    args = ap.parse_args()

    cfg = _load_cfg()
    text = build_morning(cfg) if args.kind == "morning" else build_evening(cfg)
    send_telegram(text, force_dry_run=args.dry_run)


if __name__ == "__main__":
    main()
