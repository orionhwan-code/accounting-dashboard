// 토스증권 Open API 서버 전용 클라이언트.
// client_id/secret 은 환경변수(.env.local / Vercel)에서만 읽으며 클라이언트에 노출되지 않습니다.
//   TOSS_OPENAPI_CLIENT_ID, TOSS_OPENAPI_CLIENT_SECRET (필수)
//   TOSS_OPENAPI_BASE_URL (선택, 기본 https://openapi.tossinvest.com)
// 이 파일은 서버(Route Handler / Server Action)에서만 import 하세요. 클라이언트 컴포넌트 금지.

const BASE = process.env.TOSS_OPENAPI_BASE_URL || "https://openapi.tossinvest.com";

// 액세스 토큰은 24시간 유효하므로 메모리에 캐싱하고 만료 임박 시 재발급.
let cachedToken = null; // { accessToken, expiresAt(ms) }

export function isConfigured() {
  return Boolean(process.env.TOSS_OPENAPI_CLIENT_ID && process.env.TOSS_OPENAPI_CLIENT_SECRET);
}

export async function getAccessToken() {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) {
    return cachedToken.accessToken;
  }
  const body = new URLSearchParams({
    grant_type: "client_credentials",
    client_id: process.env.TOSS_OPENAPI_CLIENT_ID,
    client_secret: process.env.TOSS_OPENAPI_CLIENT_SECRET,
  });
  const res = await fetch(`${BASE}/oauth2/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`toss token failed: ${res.status} ${await res.text()}`);
  }
  const json = await res.json();
  cachedToken = {
    accessToken: json.access_token,
    expiresAt: Date.now() + (json.expires_in ?? 86400) * 1000,
  };
  return cachedToken.accessToken;
}

// 공통 호출 헬퍼. accountSeq 를 주면 계좌성 API 용 X-Tossinvest-Account 헤더를 자동 첨부.
export async function tossFetch(path, { method = "GET", accountSeq, body } = {}) {
  const token = await getAccessToken();
  const headers = { Authorization: `Bearer ${token}` };
  if (accountSeq != null) headers["X-Tossinvest-Account"] = String(accountSeq);
  if (body) headers["Content-Type"] = "application/json";

  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const requestId = data?.error?.requestId || res.headers.get("x-request-id");
    throw new Error(`toss ${method} ${path} -> ${res.status} (requestId=${requestId}) ${JSON.stringify(data)}`);
  }
  return data;
}

// ── 시세성 API (토큰만 필요) ─────────────────────────────
export const getPrices = (symbols) =>
  tossFetch(`/api/v1/prices?symbols=${encodeURIComponent(symbols)}`);
export const getOrderbook = (symbol) =>
  tossFetch(`/api/v1/orderbook?symbol=${encodeURIComponent(symbol)}`);
export const getCandles = (symbol, interval = "1d", count = 100) =>
  tossFetch(`/api/v1/candles?symbol=${encodeURIComponent(symbol)}&interval=${interval}&count=${count}`);
export const getExchangeRate = () => tossFetch(`/api/v1/exchange-rate`);
export const getStocks = (symbols) =>
  tossFetch(`/api/v1/stocks?symbols=${encodeURIComponent(symbols)}`);

// ── 계좌성 API (토큰 + accountSeq 필요) ───────────────────
export const getAccounts = () => tossFetch(`/api/v1/accounts`);
export const getHoldings = (accountSeq) => tossFetch(`/api/v1/holdings`, { accountSeq });
export const getBuyingPower = (accountSeq, currency = "KRW") =>
  tossFetch(`/api/v1/buying-power?currency=${currency}`, { accountSeq });
export const getOrders = (accountSeq, status = "OPEN") =>
  tossFetch(`/api/v1/orders?status=${status}`, { accountSeq });

// ⚠️ 실거래 주문. 개발 중에는 소액/소수량, clientOrderId 로 중복 방지.
export const placeOrder = (accountSeq, order) =>
  tossFetch(`/api/v1/orders`, { method: "POST", accountSeq, body: order });
export const cancelOrder = (accountSeq, orderId) =>
  tossFetch(`/api/v1/orders/${orderId}/cancel`, { method: "POST", accountSeq });
