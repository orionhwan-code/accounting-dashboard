// 토스증권 Open API 매수 가능 금액 조회 프록시.
// 예: GET /api/toss/buying-power?accountSeq=1&currency=KRW
// 환경변수(TOSS_OPENAPI_CLIENT_ID/SECRET)가 없으면 ok:false 를 반환합니다.

import { getBuyingPower, isConfigured } from "@/lib/toss";

export const dynamic = "force-dynamic";

export async function GET(req) {
  if (!isConfigured()) return Response.json({ ok: false, reason: "no-credentials" });
  const { searchParams } = new URL(req.url);
  const accountSeq = searchParams.get("accountSeq");
  const currency = searchParams.get("currency") || "KRW";
  if (!accountSeq) return Response.json({ ok: false, reason: "no-account" }, { status: 400 });
  try {
    const data = await getBuyingPower(accountSeq, currency);
    return Response.json({ ok: true, result: data.result ?? null });
  } catch (e) {
    return Response.json({ ok: false, reason: "fetch-failed", message: String(e.message ?? e) });
  }
}
