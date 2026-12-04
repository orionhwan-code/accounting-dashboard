# 토스증권 Open API 단계별 가이드

토스증권 Open API(`https://openapi.tossinvest.com`)를 **신청 → 인증 → 시세 → 계좌 → 주문** 순서로
단계별로 익히고 연동하기 위한 실무 가이드입니다.

> 공식 문서: <https://developers.tossinvest.com/docs>
> 이 문서는 공식 OpenAPI 스펙 **v1.0.3** 기준으로 정리했으며, 운영 적용 전 반드시 공식 문서로 최종 검증하세요.

## 현재 진행 상태

- [x] **0단계** — 사전 신청 완료
- [x] **1단계** — `client_id` / `client_secret` 발급 완료
- [x] **연동 코드 준비** — `lib/toss.js`, `app/api/toss/*` 라우트, `.env.local.example` 추가
- [ ] **2단계** — `.env.local` 값 채우고 OAuth 토큰 발급 확인 (아래 스모크 테스트)
- [ ] **3단계** — 시세(Market Data) 조회 — *계좌 없이 토큰만으로 가능*
- [ ] **4단계** — 계좌 목록 조회 → `accountSeq` 확보
- [ ] **5단계** — 보유 주식 / 매수 가능 금액 조회
- [ ] **6단계** — 주문 생성 · 정정 · 취소
- [ ] **7단계** — 실서비스 연동 (대시보드 위젯 등)

> ✅ 발급 완료. 이제 `cp .env.local.example .env.local` 후 값만 채우면 됩니다.
> 로컬 실행: `npm run dev` → `http://localhost:3000/api/toss/prices?symbols=005930`

---

## 핵심 개념 (먼저 알아둘 것)

| 항목 | 값 |
| --- | --- |
| Base URL | `https://openapi.tossinvest.com` |
| 인증 방식 | OAuth 2.0 **Client Credentials Grant** |
| 토큰 발급 | `POST /oauth2/token` |
| 인증 헤더 | `Authorization: Bearer {access_token}` (모든 API 공통) |
| 계좌 헤더 | `X-Tossinvest-Account: {accountSeq}` (계좌·자산·주문 API에 필요) |
| 토큰 유효기간 | `expires_in` = **86400초(24시간)** — 만료 전 재발급 |
| 요청 추적 | 모든 응답에 `X-Request-Id` 헤더, 에러 본문에 `error.requestId` 포함 |

**두 종류의 API가 있다는 점**이 핵심입니다.

1. **시세성 API** (Market Data / Stock Info / Market Info) — 토큰만 있으면 호출 가능. `X-Tossinvest-Account` 불필요.
2. **계좌성 API** (Account / Asset / Order / Order Info) — 토큰 + `X-Tossinvest-Account` 헤더 둘 다 필요.

---

## 1단계 — 신청 & 키 발급

1. 사전 신청: <https://corp.tossinvest.com/ko/open-api> (✅ 완료)
2. 오픈/승인 후 **PC 웹사이트**에서 `client_id`·`client_secret` 발급
3. 발급값을 코드에 하드코딩하지 말고 환경변수로 관리

```bash
# .env.local  (이미 .gitignore에 .env* 포함되어 있는지 확인)
TOSS_OPENAPI_CLIENT_ID=c_xxxxxxxxxxxxxxxxxxxxxxx
TOSS_OPENAPI_CLIENT_SECRET=s_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TOSS_OPENAPI_BASE_URL=https://openapi.tossinvest.com
```

> ⚠️ `client_secret`은 절대 커밋/프론트엔드 노출 금지. 서버(Route Handler·Server Action)에서만 사용하세요.

---

## 2단계 — 액세스 토큰 발급 (OAuth2)

`application/x-www-form-urlencoded` 형식으로 `client_id`·`client_secret`을 토큰으로 교환합니다.

**요청**

```bash
curl -X POST https://openapi.tossinvest.com/oauth2/token \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -d "grant_type=client_credentials" \
  -d "client_id=$TOSS_OPENAPI_CLIENT_ID" \
  -d "client_secret=$TOSS_OPENAPI_CLIENT_SECRET"
```

**응답 (200)**

```json
{
  "access_token": "eyJraWQiOiIyMDI2LTA0LTAxLWtleSIsImFsZyI6IlJTMjU2In0...",
  "token_type": "Bearer",
  "expires_in": 86400
}
```

**주요 에러**

| 상태 | error | 원인 |
| --- | --- | --- |
| 400 | `invalid_request` | 필수 파라미터 누락/형식 오류 |
| 400 | `unsupported_grant_type` | `client_credentials` 외 grant 사용 |
| 401 | `invalid_client` | client_id/secret 불일치 (인증 실패) |

> 토큰은 24시간 유효하므로 매 요청마다 새로 받지 말고 **캐싱 후 만료 임박 시 재발급**하세요.

---

## 3단계 — 시세 조회 (계좌 없이 가능) ✅ 첫 실습 추천

발급 직후 가장 먼저 테스트하기 좋은 단계입니다. 토큰만 있으면 됩니다.

**현재가 — `GET /api/v1/prices`** (심볼 최대 200개, 콤마 구분)

```bash
curl "https://openapi.tossinvest.com/api/v1/prices?symbols=005930,000660,AAPL" \
  -H "Authorization: Bearer $ACCESS_TOKEN"
```

```json
{
  "result": [
    { "symbol": "005930", "timestamp": "2026-03-25T09:30:00.123+09:00", "lastPrice": "72000", "currency": "KRW" }
  ]
}
```

**그 외 Market Data / Info 엔드포인트**

| 엔드포인트 | 설명 |
| --- | --- |
| `GET /api/v1/orderbook` | 호가 조회 |
| `GET /api/v1/trades` | 최근 체결 내역 |
| `GET /api/v1/price-limits` | 상/하한가 |
| `GET /api/v1/candles?symbol=005930&interval=1d&count=100` | 캔들(분·일봉). `interval` = `1m` 또는 `1d` |
| `GET /api/v1/stocks?symbols=005930` | 종목 기본 정보 |
| `GET /api/v1/stocks/{symbol}/warnings` | 매수 유의사항 |
| `GET /api/v1/exchange-rate` | KRW↔USD 환율 |
| `GET /api/v1/market-calendar/KR` · `/US` | 장 운영 캘린더 |

> 💡 국내 심볼은 6자리 숫자(`005930`), 미국은 티커(`AAPL`).

---

## 4단계 — 계좌 목록 조회

계좌성 API를 쓰려면 먼저 `accountSeq`가 필요합니다.

```bash
curl "https://openapi.tossinvest.com/api/v1/accounts" \
  -H "Authorization: Bearer $ACCESS_TOKEN"
```

```json
{
  "result": [
    { "accountNo": "12345678901", "accountSeq": 1, "accountType": "BROKERAGE" }
  ]
}
```

응답의 **`accountSeq`(위 예시에서 `1`)** 를 이후 모든 계좌성 요청의
`X-Tossinvest-Account` 헤더에 넣습니다. (계좌가 없으면 `result: []`)

---

## 5단계 — 보유 자산 · 주문 전 확인

| 엔드포인트 | 설명 | 필수 헤더 |
| --- | --- | --- |
| `GET /api/v1/holdings` | 보유 주식(수량·매입가·평가·손익) | Bearer + Account |
| `GET /api/v1/buying-power?currency=KRW` | 매수 가능 금액 (currency=`KRW`\|`USD`) | Bearer + Account |
| `GET /api/v1/sellable-quantity` | 종목별 매도 가능 수량 | Bearer + Account |
| `GET /api/v1/commissions` | 매매 수수료 | Bearer + Account |

```bash
curl "https://openapi.tossinvest.com/api/v1/buying-power?currency=KRW" \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H "X-Tossinvest-Account: 1"
```

```json
{ "result": { "currency": "KRW", "cashBuyingPower": "5000000" } }
```

---

## 6단계 — 주문 생성 · 정정 · 취소

⚠️ **실제 계좌에 영향을 주는 API입니다. 반드시 소액/유의해서 테스트하세요.**

**주문 생성 — `POST /api/v1/orders`**

```bash
curl -X POST "https://openapi.tossinvest.com/api/v1/orders" \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H "X-Tossinvest-Account: 1" \
  -H "Content-Type: application/json" \
  -d '{
    "clientOrderId": "my-order-001",
    "symbol": "005930",
    "side": "BUY",
    "orderType": "LIMIT",
    "quantity": "10",
    "price": "70000"
  }'
```

**요청 필드 요약**

| 필드 | 값 | 비고 |
| --- | --- | --- |
| `clientOrderId` | 임의 고유값 | 멱등/추적용 (권장) |
| `symbol` | `005930` / `AAPL` | 종목 |
| `side` | `BUY` \| `SELL` | 매수/매도 |
| `orderType` | `LIMIT` \| `MARKET` | 지정가/시장가 |
| `quantity` | 수량 | 수량 기반 주문 |
| `price` | 지정가 | `LIMIT`일 때 |
| `orderAmount` | 금액 | 미국 소수점 매수(금액 기반) |
| `timeInForce` | `CLS` 등 | 종가(LOC) 등 |

주문 예시 3종:

- 국내 지정가 매수: `{ symbol:"005930", side:"BUY", orderType:"LIMIT", quantity:"10", price:"70000" }`
- 미국 소수점 시장가 매수(금액): `{ symbol:"AAPL", side:"BUY", orderType:"MARKET", orderAmount:"100.5" }`
- 미국 종가지정가(LOC): `{ symbol:"AAPL", side:"BUY", orderType:"LIMIT", timeInForce:"CLS", quantity:"10", price:"185.5" }`

**주문 조회/정정/취소**

| 엔드포인트 | 설명 |
| --- | --- |
| `GET /api/v1/orders?status=OPEN` | 주문 목록 (진행중=OPEN) |
| `GET /api/v1/orders/{orderId}` | 주문 상세 (부분 체결 포함) |
| `POST /api/v1/orders/{orderId}/modify` | 주문 정정(가격/수량) |
| `POST /api/v1/orders/{orderId}/cancel` | 주문 취소 |

---

## 7단계 — 코드로 연동하기 (Node.js / Next.js)

이 저장소에는 아래 파일이 **이미 추가되어 있습니다**. `.env.local`만 채우면 동작합니다.

- `lib/toss.js` — 서버 전용 클라이언트(토큰 캐싱 + 헬퍼)
- `app/api/toss/prices/route.js` — `GET /api/toss/prices?symbols=005930,AAPL`
- `app/api/toss/accounts/route.js` — `GET /api/toss/accounts`
- `.env.local.example` — 자격증명 템플릿

아래는 `lib/toss.js`의 핵심 구조입니다.

```js
// lib/toss.js  (서버 전용 — 클라이언트 컴포넌트에서 import 금지)
const BASE = process.env.TOSS_OPENAPI_BASE_URL || "https://openapi.tossinvest.com";

let cachedToken = null; // { accessToken, expiresAt }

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
  });
  if (!res.ok) throw new Error(`token failed: ${res.status} ${await res.text()}`);
  const json = await res.json();
  cachedToken = {
    accessToken: json.access_token,
    expiresAt: Date.now() + json.expires_in * 1000,
  };
  return cachedToken.accessToken;
}

// 공통 호출 헬퍼. accountSeq를 주면 계좌 헤더 자동 첨부.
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
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status} ${JSON.stringify(data)}`);
  return data;
}

// 사용 예
export const getPrices = (symbols) =>
  tossFetch(`/api/v1/prices?symbols=${encodeURIComponent(symbols)}`);
export const getAccounts = () => tossFetch(`/api/v1/accounts`);
export const getHoldings = (accountSeq) => tossFetch(`/api/v1/holdings`, { accountSeq });
export const placeOrder = (accountSeq, order) =>
  tossFetch(`/api/v1/orders`, { method: "POST", accountSeq, body: order });
```

발급 후 스모크 테스트:

```bash
# 토큰 → 현재가 한 번에 확인 (jq 필요)
TOKEN=$(curl -s -X POST https://openapi.tossinvest.com/oauth2/token \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -d grant_type=client_credentials \
  -d client_id=$TOSS_OPENAPI_CLIENT_ID \
  -d client_secret=$TOSS_OPENAPI_CLIENT_SECRET | jq -r .access_token)

curl -s "https://openapi.tossinvest.com/api/v1/prices?symbols=005930" \
  -H "Authorization: Bearer $TOKEN" | jq
```

---

## 에러 처리 & 주의사항

- **에러 응답 공통 형태** (시세/계좌성 API):
  ```json
  { "error": { "requestId": "01HXYZ...", "code": "invalid-request", "message": "요청이 올바르지 않습니다.", "data": { "field": "symbols" } } }
  ```
  문제 문의 시 `requestId`(= 응답 `X-Request-Id`)를 함께 전달하면 추적이 쉽습니다.
- **401 `invalid_token` / 토큰 만료**: `WWW-Authenticate` 헤더로 챌린지가 옵니다 → 토큰 재발급 후 재시도.
- **Rate Limit**: 시세 호가·현재가·체결·상하한가는 `MARKET_DATA` 그룹으로 별도 제한이 있으니, 폴링 주기를 과도하게 짧게 잡지 마세요. 종목 기본정보 등은 영업일 단위 갱신이라 캐싱 권장.
- **주문 API는 실거래**입니다. 개발 중에는 소액·소수량으로, 그리고 `clientOrderId`로 중복 주문을 방지하세요.

## 참고 링크

- 공식 문서: <https://developers.tossinvest.com/docs>
- 신청: <https://corp.tossinvest.com/ko/open-api>
