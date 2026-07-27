// 구글 시트(Apps Script 웹앱)와 데이터를 주고받는 프록시.
// 실제 시트 URL은 Vercel 환경변수 SHEET_WEBHOOK_URL 에 넣습니다(클라이언트에 노출 안 됨).
// 환경변수가 없으면 ok:false 를 반환하고, 앱은 자동으로 브라우저 저장으로 대체됩니다.

export const dynamic = "force-dynamic";

const SHEET_URL = process.env.SHEET_WEBHOOK_URL;

export async function GET() {
  if (!SHEET_URL) return Response.json({ ok: false, reason: "no-url" });
  try {
    const r = await fetch(SHEET_URL, { method: "GET", cache: "no-store", redirect: "follow" });
    const j = await r.json();
    return Response.json({ ok: true, data: j.data ?? null, updatedAt: j.updatedAt ?? null });
  } catch (e) {
    return Response.json({ ok: false, reason: "fetch-failed" });
  }
}

export async function POST(req) {
  if (!SHEET_URL) return Response.json({ ok: false, reason: "no-url" });
  try {
    const body = await req.text();
    const r = await fetch(SHEET_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      redirect: "follow",
    });
    const j = await r.json().catch(() => ({}));
    return Response.json({ ok: true, updatedAt: j.updatedAt ?? null });
  } catch (e) {
    return Response.json({ ok: false, reason: "post-failed" });
  }
}
