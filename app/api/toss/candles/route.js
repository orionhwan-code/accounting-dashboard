// 토스증권 Open API 캔들(OHLCV) 조회 프록시.
// 예: GET /api/toss/candles?symbol=005930&interval=1d&count=2
// 환경변수(TOSS_OPENAPI_CLIENT_ID/SECRET)가 없으면 ok:false 를 반환합니다.

import { getCandles, isConfigured } from "@/lib/toss";

export const dynamic = "force-dynamic";

export async function GET(req) {
  if (!isConfigured()) return Response.json({ ok: false, reason: "no-credentials" });
  const { searchParams } = new URL(req.url);
  const symbol = searchParams.get("symbol");
  const interval = searchParams.get("interval") || "1d";
  const count = Number(searchParams.get("count")) || 2;
  if (!symbol) return Response.json({ ok: false, reason: "no-symbol" }, { status: 400 });
  try {
    const data = await getCandles(symbol, interval, count);
    return Response.json({ ok: true, result: data.result ?? null });
  } catch (e) {
    return Response.json({ ok: false, reason: "fetch-failed", message: String(e.message ?? e) });
  }
}
