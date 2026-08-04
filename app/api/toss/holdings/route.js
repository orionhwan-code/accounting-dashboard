// 토스증권 Open API 보유 주식 조회 프록시.
// 예: GET /api/toss/holdings?accountSeq=1
// 환경변수(TOSS_OPENAPI_CLIENT_ID/SECRET)가 없으면 ok:false 를 반환합니다.

import { getHoldings, isConfigured } from "@/lib/toss";

export const dynamic = "force-dynamic";

export async function GET(req) {
  if (!isConfigured()) return Response.json({ ok: false, reason: "no-credentials" });
  const { searchParams } = new URL(req.url);
  const accountSeq = searchParams.get("accountSeq");
  if (!accountSeq) return Response.json({ ok: false, reason: "no-account" }, { status: 400 });
  try {
    const data = await getHoldings(accountSeq);
    return Response.json({ ok: true, result: data.result ?? null });
  } catch (e) {
    return Response.json({ ok: false, reason: "fetch-failed", message: String(e.message ?? e) });
  }
}
