// 토스증권 Open API 현재가 조회 프록시.
// 예: GET /api/toss/prices?symbols=005930,000660,AAPL
// 환경변수(TOSS_OPENAPI_CLIENT_ID/SECRET)가 없으면 ok:false 를 반환합니다.

import { getPrices, isConfigured } from "@/lib/toss";

export const dynamic = "force-dynamic";

export async function GET(req) {
  if (!isConfigured()) return Response.json({ ok: false, reason: "no-credentials" });
  const { searchParams } = new URL(req.url);
  const symbols = searchParams.get("symbols");
  if (!symbols) return Response.json({ ok: false, reason: "no-symbols" }, { status: 400 });
  try {
    const data = await getPrices(symbols);
    return Response.json({ ok: true, result: data.result ?? [] });
  } catch (e) {
    return Response.json({ ok: false, reason: "fetch-failed", message: String(e.message ?? e) });
  }
}
