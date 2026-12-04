// 토스증권 Open API 종목 기본정보(이름 등) 조회 프록시.
// 예: GET /api/toss/stocks?symbols=005930,AAPL
// 환경변수(TOSS_OPENAPI_CLIENT_ID/SECRET)가 없으면 ok:false 를 반환합니다.

import { getStocks, isConfigured } from "@/lib/toss";

export const dynamic = "force-dynamic";

export async function GET(req) {
  if (!isConfigured()) return Response.json({ ok: false, reason: "no-credentials" });
  const { searchParams } = new URL(req.url);
  const symbols = searchParams.get("symbols");
  if (!symbols) return Response.json({ ok: false, reason: "no-symbols" }, { status: 400 });
  try {
    const data = await getStocks(symbols);
    // 필요한 필드만 추려서 반환 (symbol, name, market, currency)
    const result = (data.result ?? []).map((s) => ({
      symbol: s.symbol, name: s.name, market: s.market, currency: s.currency,
    }));
    return Response.json({ ok: true, result });
  } catch (e) {
    return Response.json({ ok: false, reason: "fetch-failed", message: String(e.message ?? e) });
  }
}
