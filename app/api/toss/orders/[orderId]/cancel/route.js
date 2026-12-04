// 토스증권 Open API 주문 취소 프록시.
// ⚠️ 실거래입니다. TOSS_ENABLE_ORDERS=true 일 때만 동작합니다.
//   POST /api/toss/orders/{orderId}/cancel?accountSeq=1

import { cancelOrder, isConfigured } from "@/lib/toss";

export const dynamic = "force-dynamic";

const ORDERS_ENABLED = process.env.TOSS_ENABLE_ORDERS === "true";

export async function POST(req, { params }) {
  if (!isConfigured()) return Response.json({ ok: false, reason: "no-credentials" });
  if (!ORDERS_ENABLED) return Response.json({ ok: false, reason: "orders-disabled" });
  const { searchParams } = new URL(req.url);
  const accountSeq = searchParams.get("accountSeq");
  if (!accountSeq) return Response.json({ ok: false, reason: "no-account" }, { status: 400 });
  try {
    const data = await cancelOrder(accountSeq, params.orderId);
    return Response.json({ ok: true, result: data.result ?? data });
  } catch (e) {
    return Response.json({ ok: false, reason: "cancel-failed", message: String(e.message ?? e) });
  }
}
