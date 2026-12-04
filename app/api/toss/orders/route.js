// 토스증권 Open API 주문 조회(GET) / 생성(POST) 프록시.
// ⚠️ POST 는 실거래입니다. 안전을 위해 환경변수 TOSS_ENABLE_ORDERS=true 일 때만 동작합니다.
//   GET  /api/toss/orders?accountSeq=1&status=OPEN
//   POST /api/toss/orders   body: { accountSeq, order: { symbol, side, orderType, quantity, price, ... } }

import { getOrders, placeOrder, isConfigured } from "@/lib/toss";

export const dynamic = "force-dynamic";

const ORDERS_ENABLED = process.env.TOSS_ENABLE_ORDERS === "true";

export async function GET(req) {
  if (!isConfigured()) return Response.json({ ok: false, reason: "no-credentials" });
  const { searchParams } = new URL(req.url);
  const accountSeq = searchParams.get("accountSeq");
  const status = searchParams.get("status") || "OPEN";
  if (!accountSeq) return Response.json({ ok: false, reason: "no-account" }, { status: 400 });
  try {
    const data = await getOrders(accountSeq, status);
    return Response.json({ ok: true, result: data.result ?? [] });
  } catch (e) {
    return Response.json({ ok: false, reason: "fetch-failed", message: String(e.message ?? e) });
  }
}

export async function POST(req) {
  if (!isConfigured()) return Response.json({ ok: false, reason: "no-credentials" });
  if (!ORDERS_ENABLED) return Response.json({ ok: false, reason: "orders-disabled" });
  let body;
  try {
    body = await req.json();
  } catch {
    return Response.json({ ok: false, reason: "bad-json" }, { status: 400 });
  }
  const { accountSeq, order } = body || {};
  if (!accountSeq || !order?.symbol || !order?.side || !order?.orderType) {
    return Response.json({ ok: false, reason: "invalid-order" }, { status: 400 });
  }
  try {
    const data = await placeOrder(accountSeq, order);
    return Response.json({ ok: true, result: data.result ?? data });
  } catch (e) {
    return Response.json({ ok: false, reason: "order-failed", message: String(e.message ?? e) });
  }
}
