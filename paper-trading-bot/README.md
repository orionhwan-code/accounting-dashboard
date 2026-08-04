# Paper Trading Bot — 5 assets, 3 strategies

A safety-first automated trading bot that watches **5 markets** with **3 strategies**,
sizes every position to a fixed **1% risk**, and defaults to **paper trading**. It is
built to follow the order that matters: **backtest → 2 weeks of paper trading →
(only then) live**, with a triple-locked gate in front of real money.

> ⚠️ **This is educational software. It does not guarantee profit. Trading is
> risky and most retail traders lose money. You are responsible for your own
> decisions, taxes, and outcomes. Past/backtested performance does not predict
> future results.**

---

## What it trades

| Asset | Strategy | Timeframe | Idea |
|-------|----------|-----------|------|
| **SPY** (S&P 500 ETF) | Mean reversion | 15m | Long/short at ±1.5σ from a 20-period SMA; exit on return to mean |
| **QQQ** (Nasdaq-100 ETF) | Mean reversion | 15m | Same, wider ±1.8σ band (higher volatility) |
| **BTC/USD** (Bitcoin) | Breakout | 1h | Break 20-period channel on ≥1.5× avg volume; 2×ATR trailing stop |
| **GLD** (Gold **ETF**) | Trend following | 4h | 50/200 EMA cross; 3×ATR trailing stop |
| **USO** (Crude Oil **ETF**) | Trend following | 4h | 50/200 EMA cross; 3×ATR trailing stop |

> **GLD and USO are commodity ETF *proxies*, not futures.** Alpaca trades stocks,
> ETFs, and crypto — not commodity futures. GLD tracks gold and USO tracks crude
> oil, but their return profiles are **not** identical to the underlying
> commodity (roll cost, tracking error, etc.). Treat them as ETF stand-ins.

---

## Risk rules (non-negotiable)

1. **1% per trade.** `qty = (equity × 1%) ÷ |entry − stop|`. The **stop distance
   sets the size**, never the reverse. If the stop distance is ≤ 0 the order is skipped.
2. **ATR-based sizing.** Because the stop is an ATR multiple, quiet assets get
   larger positions and volatile assets get smaller ones — the **dollar risk stays constant**.
3. **Correlation filter.** If SPY *and* QQQ are both long, a new BTC/USD long is blocked.
4. **Hard stop, no exceptions.** Every position carries the stop it opened with.
   The bot never widens, removes, or "gives it room." Both the backtest **and**
   the live/paper loop check the stop every cycle (ratcheting trailing stops in
   your favour) and flatten the position the moment price breaches it — so live
   behaviour matches the backtest. (Fills are market orders during trading
   hours; an overnight gap through the stop exits at the next price, not the
   stop level.)
5. **10% max-drawdown circuit breaker.** At 10% below peak equity the bot cancels
   orders, flattens positions, and sets state `STOPPED`. It stays STOPPED until a
   human runs `resume`. Peak equity is persisted, so a restart never resets the baseline.

Verified by `tests/test_risk.py` and `tests/test_live_requires_triple_confirm.py`.

---

## The real-money triple lock

Real money is reached **only** when all three are present at once:

1. `ALPACA_PAPER=false`
2. `ALPACA_LIVE_CONFIRM=I_UNDERSTAND_REAL_MONEY`
3. the **`live`** subcommand (the explicit CLI live-intent — the "`--live`" lock)

Miss any one and the bot **downgrades to paper** and prints which lock was missing
(`broker.resolve_mode`, tested exhaustively). With **no** environment variables at
all, it connects **only** to the paper endpoint `paper-api.alpaca.markets`.

When live *does* start, it prints a red-flag banner, current balance, the max loss
for a single trade, and a 10-second countdown before doing anything.

---

## Setup

> 📄 Step-by-step run guide (Windows / macOS / Linux), incl. the 2-week paper
> checklist and troubleshooting: **[STEP5_RUNBOOK.md](STEP5_RUNBOOK.md)**.

```bash
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env        # then paste your PAPER keys into .env
```

Get free paper keys at the [Alpaca paper dashboard](https://app.alpaca.markets/).
**Never commit `.env`** (it is git-ignored).

Without keys the bot still runs end-to-end: `data.py` falls back to a
**deterministic synthetic price series** so you can exercise the pipeline and
tests offline. Synthetic data is **not real market data** — its backtest numbers
are for wiring/logic checks only, never for evaluating a strategy.

---

## Commands

```bash
python main.py backtest --months 6           # 6-month backtest, writes results/
python main.py backtest --months 24 --oos-frac 0.3   # hold out last 30% as out-of-sample
python main.py backtest --months 6 --slippage-bps 10
python main.py account                       # verify Alpaca connection + balance
python main.py paper --dry-run               # compute orders, send nothing
python main.py paper --once                  # one paper cycle
python main.py paper                         # continuous paper loop
python main.py live --once                   # one live cycle (needs triple lock)
python main.py status                        # positions, equity, drawdown, state
python main.py stop --close-all              # flatten + STOPPED
python main.py resume                        # STOPPED -> RUNNING
python report.py morning --dry-run           # 7am briefing preview
python report.py evening --dry-run           # 9pm briefing preview
```

## Outputs

- `trades.csv` — every fill: time, asset, side, entry, exit, pnl, qty
- `daily_pnl.csv` — daily equity / realized pnl / open positions / mode
- `state.json` — peak equity + RUNNING/STOPPED + positions (restart-safe)
- `results/metrics.csv`, `results/backtest_trades.csv`, `results/backtest_results.png`

## Backtest integrity

- **No look-ahead:** signals compute on bar *i*, fills happen at bar *i+1*'s open
  (`resolve_fill_price`, tested in `tests/test_no_lookahead.py`). A last-bar signal
  is skipped, not filled on its own close.
- **Costs always applied and printed:** commission + slippage from `config.yaml`
  are applied to every fill and echoed in the results header. Re-run with
  `--slippage-bps 5` and `--slippage-bps 10` — if returns swing wildly, the edge
  is fragile.
- 6 months is a first filter, not a certificate. Check: did trades actually
  happen? Max drawdown ≤ 15%? Any strategy with a negative Sharpe is dropped. Is
  one asset carrying the whole result (concentration, not diversification)?
- **Per-asset rows** judge each strategy alone on its own capital. The
  **PORTFOLIO** row is a single shared-capital simulation (one $100k pool, the
  correlation filter, hard stops) — so it can never report an impossible
  >100% loss the way summing independent per-asset P&Ls would.
- **Buy & hold benchmark** is printed every run: split capital equally across
  the assets and just hold. Active trading has to *beat* this null hypothesis —
  if the active portfolio underperforms buy-and-hold, the trading destroyed
  value. (Holding can also lose; it is a reference, not a recommendation.)
- **`--oos-frac 0.3`** holds out the last 30% of the timeline as out-of-sample.
  Tune parameters looking only at the IN-SAMPLE block, then trust the
  OUT-OF-SAMPLE block. If OOS is far worse than IN-SAMPLE, the parameters are
  overfit. Trend strategies (GLD/USO, 4h 50/200 EMA) need `--months 12`+ or the
  200-EMA barely warms up and produces near-zero trades.

## Telegram briefings (optional)

Set `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` in `.env`. Sending is **dry-run by
default** — with `TELEGRAM_DRY_RUN=true` (or no token) it only prints a console
preview. Flip to `false` to actually send. Tokens are never logged.

## Tests

```bash
python -m pytest -q
```

- `tests/test_risk.py` — 1% sizing, inverse-volatility sizing, correlation filter,
  10% drawdown halt, restart-safe peak/STOPPED persistence.
- `tests/test_live_requires_triple_confirm.py` — every partial lock stays paper;
  only all three open live.
- `tests/test_no_lookahead.py` — next-bar fills, last-bar skip, slippage direction.

---

## Before you ever go live

- 2+ weeks of paper trading completed
- Paper results not wildly off backtest expectations
- Stop command verified to actually flatten positions
- Start with money you can afford to lose entirely; first week, 1–2 assets only
- 24/7 host (VPS) with auto-restart (PM2/systemd)

**Not investment advice.** Educational example only.
