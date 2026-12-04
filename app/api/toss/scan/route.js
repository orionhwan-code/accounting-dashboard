// 토스증권 Open API 기반 시그널 스캐너 (드라이런 · 주문 없음).
// 후보 종목 풀을 받아 각 종목의 1분봉 거래량 급증 + 호가 매도잔량 비율을 계산해
// "매수 신호" 여부를 판단합니다. 시장 전체 스크리닝이 아니라 지정한 후보군만 감시합니다.
//   GET /api/toss/scan?symbols=005930,AAPL&volMult=3&askRatio=2&lookback=5
//     volMult  : 거래량 급증 배수 (현재 분봉 vs 직전 lookback개 평균)
//     askRatio : 매도잔량/매수잔량 비율 임계 (매도잔량이 많을수록 큼)
//     lookback : 평균 계산에 쓸 직전 분봉 개수

import { getCandles, getOrderbook, isConfigured } from "@/lib/toss";

export const dynamic = "force-dynamic";

const MAX_SYMBOLS = 30;

// 동시 호출 수 제한 (Market Data rate limit 보호)
async function mapPool(items, size, fn) {
  const out = [];
  let i = 0;
  const workers = Array.from({ length: Math.min(size, items.length) }, async () => {
    while (i < items.length) {
      const idx = i++;
      out[idx] = await fn(items[idx], idx);
    }
  });
  await Promise.all(workers);
  return out;
}

const num = (v) => { const n = Number(v); return isFinite(n) ? n : 0; };

async function scanOne(symbol, volMult, askRatio, lookback) {
  try {
    const [cd, ob] = await Promise.all([
      getCandles(symbol, "1m", lookback + 1),
      getOrderbook(symbol),
    ]);
    const candles = cd?.result?.candles || [];
    if (candles.length < 2) return { symbol, note: "no-data" };

    const cur = candles[0];              // 최신(진행중) 분봉
    const prev = candles.slice(1, lookback + 1);
    const avgVol = prev.length ? prev.reduce((s, c) => s + num(c.volume), 0) / prev.length : 0;
    const curVol = num(cur.volume);
    const close = num(cur.closePrice);
    const currency = cur.currency;

    const asks = ob?.result?.asks || [];
    const bids = ob?.result?.bids || [];
    const sumAsk = asks.reduce((s, a) => s + num(a.volume), 0);
    const sumBid = bids.reduce((s, b) => s + num(b.volume), 0);

    const volSurge = avgVol > 0 ? curVol / avgVol : null;
    const askBid = sumBid > 0 ? sumAsk / sumBid : null;
    const tradeValue = close * curVol; // 현재 분봉 거래대금(근사)

    const signal =
      volSurge != null && askBid != null &&
      volSurge >= volMult && askBid >= askRatio;

    return { symbol, currency, close, curVol, avgVol, volSurge, sumAsk, sumBid, askBid, tradeValue, signal };
  } catch (e) {
    return { symbol, note: "error", message: String(e.message ?? e) };
  }
}

export async function GET(req) {
  if (!isConfigured()) return Response.json({ ok: false, reason: "no-credentials" });
  const { searchParams } = new URL(req.url);
  const raw = searchParams.get("symbols") || "";
  const symbols = [...new Set(raw.split(",").map((s) => s.trim()).filter(Boolean))].slice(0, MAX_SYMBOLS);
  if (!symbols.length) return Response.json({ ok: false, reason: "no-symbols" }, { status: 400 });

  const volMult = Number(searchParams.get("volMult")) || 3;
  const askRatio = Number(searchParams.get("askRatio")) || 2;
  const lookback = Math.max(2, Number(searchParams.get("lookback")) || 5);

  try {
    const result = await mapPool(symbols, 3, (sym) => scanOne(sym, volMult, askRatio, lookback));
    // 신호 우선 → 거래량 급증 순 정렬
    result.sort((a, b) => (Number(b.signal) - Number(a.signal)) || ((b.volSurge || 0) - (a.volSurge || 0)));
    return Response.json({ ok: true, params: { volMult, askRatio, lookback }, count: symbols.length, result });
  } catch (e) {
    return Response.json({ ok: false, reason: "scan-failed", message: String(e.message ?? e) });
  }
}
