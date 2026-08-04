"""
portfolio.py — positions, equity, peak-equity persistence, run state, and the
trades.csv / daily_pnl.csv logs.

Peak equity and the RUNNING/STOPPED state are persisted to a JSON state file so
that restarting the process does NOT reset the drawdown baseline or silently
un-stop a halted bot. STOPPED stays STOPPED until a human runs `resume`.
"""
from __future__ import annotations

import csv
import json
import os
from dataclasses import asdict, dataclass, field
from datetime import datetime, timezone


@dataclass
class Position:
    symbol: str
    side: str          # "long" | "short"
    qty: float
    entry: float
    stop: float
    entry_time: str


@dataclass
class Trade:
    time: str
    symbol: str
    side: str
    entry: float
    exit: float
    pnl: float
    qty: float


TRADE_HEADER = ["time", "symbol", "side", "entry", "exit", "pnl", "qty"]
DAILY_HEADER = ["date", "equity", "realized_pnl", "open_positions", "mode"]


class Portfolio:
    def __init__(self, starting_equity: float, state_file: str = "state.json",
                 trades_csv: str = "trades.csv", daily_pnl_csv: str = "daily_pnl.csv"):
        self.starting_equity = float(starting_equity)
        self.state_file = state_file
        self.trades_csv = trades_csv
        self.daily_pnl_csv = daily_pnl_csv

        self.equity = float(starting_equity)
        self.cash = float(starting_equity)
        self.positions: dict[str, Position] = {}
        self.peak_equity = float(starting_equity)
        self.state = "RUNNING"  # or "STOPPED"
        self.realized_pnl = 0.0

        self._load_state()

    # --- state persistence ---------------------------------------------- #
    def _load_state(self) -> None:
        if os.path.exists(self.state_file):
            with open(self.state_file) as fh:
                data = json.load(fh)
            self.peak_equity = float(data.get("peak_equity", self.peak_equity))
            self.state = data.get("state", "RUNNING")
            self.equity = float(data.get("equity", self.equity))
            self.cash = float(data.get("cash", self.cash))
            self.realized_pnl = float(data.get("realized_pnl", 0.0))
            for sym, p in data.get("positions", {}).items():
                self.positions[sym] = Position(**p)

    def save_state(self) -> None:
        data = {
            "peak_equity": self.peak_equity,
            "state": self.state,
            "equity": self.equity,
            "cash": self.cash,
            "realized_pnl": self.realized_pnl,
            "positions": {s: asdict(p) for s, p in self.positions.items()},
            "updated": _now_iso(),
        }
        tmp = self.state_file + ".tmp"
        with open(tmp, "w") as fh:
            json.dump(data, fh, indent=2)
        os.replace(tmp, self.state_file)  # atomic

    # --- equity / peak --------------------------------------------------- #
    def update_peak(self) -> None:
        if self.equity > self.peak_equity:
            self.peak_equity = self.equity

    def sides(self) -> dict[str, str]:
        return {s: p.side for s, p in self.positions.items()}

    # --- position lifecycle --------------------------------------------- #
    def open_position(self, symbol: str, side: str, qty: float, entry: float,
                      stop: float) -> Position:
        pos = Position(symbol=symbol, side=side, qty=qty, entry=entry, stop=stop,
                       entry_time=_now_iso())
        self.positions[symbol] = pos
        return pos

    def close_position(self, symbol: str, exit_price: float) -> Trade | None:
        pos = self.positions.pop(symbol, None)
        if pos is None:
            return None
        direction = 1 if pos.side == "long" else -1
        pnl = (exit_price - pos.entry) * pos.qty * direction
        self.realized_pnl += pnl
        self.equity += pnl
        self.update_peak()
        trade = Trade(time=_now_iso(), symbol=symbol, side=pos.side,
                      entry=pos.entry, exit=exit_price, pnl=pnl, qty=pos.qty)
        self.record_trade(trade)
        return trade

    # --- STOPPED / RUNNING ---------------------------------------------- #
    def stop(self) -> None:
        self.state = "STOPPED"
        self.save_state()

    def resume(self) -> None:
        self.state = "RUNNING"
        self.save_state()

    @property
    def is_stopped(self) -> bool:
        return self.state == "STOPPED"

    # --- logs ------------------------------------------------------------ #
    def record_trade(self, trade: Trade) -> None:
        _append_csv(self.trades_csv, TRADE_HEADER, [
            trade.time, trade.symbol, trade.side,
            f"{trade.entry:.4f}", f"{trade.exit:.4f}",
            f"{trade.pnl:.2f}", f"{trade.qty:g}",
        ])

    def record_daily_pnl(self, mode: str, date: str | None = None) -> None:
        date = date or _now_iso()[:10]
        _append_csv(self.daily_pnl_csv, DAILY_HEADER, [
            date, f"{self.equity:.2f}", f"{self.realized_pnl:.2f}",
            len(self.positions), mode,
        ])


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def _append_csv(path: str, header: list, row: list) -> None:
    exists = os.path.exists(path)
    with open(path, "a", newline="") as fh:
        writer = csv.writer(fh)
        if not exists:
            writer.writerow(header)
        writer.writerow(row)
