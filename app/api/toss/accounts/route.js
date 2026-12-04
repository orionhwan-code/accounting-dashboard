// 토스증권 Open API 계좌 목록 조회 프록시.
// 예: GET /api/toss/accounts  → result[].accountSeq 를 이후 계좌성 API 헤더에 사용
// 환경변수(TOSS_OPENAPI_CLIENT_ID/SECRET)가 없으면 ok:false 를 반환합니다.

import { getAccounts, isConfigured } from "@/lib/toss";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isConfigured()) return Response.json({ ok: false, reason: "no-credentials" });
  try {
    const data = await getAccounts();
    return Response.json({ ok: true, result: data.result ?? [] });
  } catch (e) {
    return Response.json({ ok: false, reason: "fetch-failed", message: String(e.message ?? e) });
  }
}
