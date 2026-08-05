"use client";

// 토스증권 Open API 연동 보드.
// 관심종목 시세 + 보유 포트폴리오 + 매수가능금액 + 주문 + 시그널 스캐너.
// 각 섹션(블록)은 "배치 편집" 모드에서 위/아래로 순서를 바꿀 수 있고 순서는 저장됩니다.
// 데이터는 서버 라우트(/api/toss/*)를 통해서만 받아오며 client_secret 은 노출되지 않습니다.

import { useCallback, useEffect, useRef, useState } from "react";
import { Card, SectionTitle } from "./ui";
import TossScanner from "./TossScanner";

const DEFAULT_WATCHLIST = "005930,000660,AAPL";
const WATCH_KEY = "toss_watchlist";
const REFRESH_KEY = "toss_refresh_sec";
const HIDE_KEY = "toss_hide_holdings";
const ORDER_KEY = "toss_block_order";

// 재배치 가능한 블록 목록 (기본 순서)
const BLOCKS = [
  { id: "summary", label: "포트폴리오 요약" },
  { id: "buyingPower", label: "매수 가능 금액" },
  { id: "holdings", label: "보유 종목" },
  { id: "orders_open", label: "미체결 주문" },
  { id: "order", label: "주문" },
  { id: "watchlist", label: "관심종목 시세" },
  { id: "scanner", label: "시그널 스캐너" },
];
const DEFAULT_ORDER = BLOCKS.map((b) => b.id);

function normalizeOrder(saved) {
  const base = Array.isArray(saved) ? saved.filter((id) => DEFAULT_ORDER.includes(id)) : [];
  DEFAULT_ORDER.forEach((id) => { if (!base.includes(id)) base.push(id); });
  return base;
}

// ── 포맷 헬퍼 ────────────────────────────────────────
function money(v, currency = "KRW") {
  const n = Number(v);
  if (!isFinite(n)) return "-";
  if (currency === "USD") return `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  return `${Math.round(n).toLocaleString("ko-KR")}원`;
}
function pct(v) {
  const n = Number(v);
  if (!isFinite(n)) return "-";
  return `${(n * 100).toFixed(2)}%`;
}
function plColor(v) {
  const n = Number(v);
  if (n > 0) return "text-rose-600";
  if (n < 0) return "text-blue-600";
  return "text-slate-500";
}
function arrow(v) {
  const n = Number(v);
  if (n > 0) return "▲";
  if (n < 0) return "▼";
  return "";
}

export default function TossInvest() {
  const [watchInput, setWatchInput] = useState(DEFAULT_WATCHLIST);
  const [prices, setPrices] = useState([]);
  const [holdings, setHoldings] = useState(null);
  const [buyingPower, setBuyingPower] = useState(null);
  const [openOrders, setOpenOrders] = useState([]);
  const [accountSeq, setAccountSeq] = useState(null);
  const [status, setStatus] = useState("idle");
  const [errorMsg, setErrorMsg] = useState("");
  const [updatedAt, setUpdatedAt] = useState(null);
  const [refreshSec, setRefreshSec] = useState(0);
  const [names, setNames] = useState({});
  const namesRef = useRef({});
  const [prevClose, setPrevClose] = useState({}); // symbol -> 전일종가
  const prevCloseRef = useRef({});
  const [hideHoldings, setHideHoldings] = useState(false);
  const [symbolWarn, setSymbolWarn] = useState(false); // 유효하지 않은 종목 입력 감지

  // 블록 순서 / 배치 편집
  const [order, setOrder] = useState(DEFAULT_ORDER);
  const [editLayout, setEditLayout] = useState(false);

  // 주문 폼
  const [order_, setOrder_] = useState({ side: "BUY", symbol: "", orderType: "LIMIT", quantity: "", price: "" });
  const [confirming, setConfirming] = useState(false);
  const [orderMsg, setOrderMsg] = useState(null);
  const [placing, setPlacing] = useState(false);

  useEffect(() => {
    try {
      const w = localStorage.getItem(WATCH_KEY);
      if (w) setWatchInput(w);
      const r = localStorage.getItem(REFRESH_KEY);
      if (r) setRefreshSec(Number(r) || 0);
      if (localStorage.getItem(HIDE_KEY) === "1") setHideHoldings(true);
      const o = JSON.parse(localStorage.getItem(ORDER_KEY) || "null");
      setOrder(normalizeOrder(o));
    } catch { setOrder(DEFAULT_ORDER); }
  }, []);

  const load = useCallback(async () => {
    setStatus("loading");
    setErrorMsg("");
    try {
      // 관심종목은 종목코드/티커만 유효 (한글명 등은 API가 거부) → 유효한 것만 조회
      const wanted = watchInput.split(",").map((s) => s.trim()).filter(Boolean);
      const validSyms = wanted.filter((s) => /^[A-Za-z0-9.\-]+$/.test(s));
      setSymbolWarn(validSyms.length !== wanted.length);

      let pr = { ok: true, result: [] };
      if (validSyms.length) {
        pr = await fetch(`/api/toss/prices?symbols=${encodeURIComponent(validSyms.join(","))}`).then((r) => r.json());
      }
      if (!pr.ok && pr.reason === "no-credentials") { setStatus("no-credentials"); return; }
      if (pr.ok) {
        setPrices(pr.result || []);

        const missing = (pr.result || []).map((p) => p.symbol).filter((s) => !namesRef.current[s]);
        if (missing.length) {
          const st = await fetch(`/api/toss/stocks?symbols=${encodeURIComponent(missing.join(","))}`).then((r) => r.json());
          if (st.ok) {
            const add = {};
            (st.result || []).forEach((x) => { if (x.name) add[x.symbol] = x.name; });
            namesRef.current = { ...namesRef.current, ...add };
            setNames({ ...namesRef.current });
          }
        }

        // 전일종가 조회 (등락률 계산용) — 심볼별 1회만, 세션 캐시
        const needPrev = (pr.result || []).map((p) => p.symbol).filter((s) => !(s in prevCloseRef.current));
        if (needPrev.length) {
          const results = await Promise.all(needPrev.map((sym) =>
            fetch(`/api/toss/candles?symbol=${encodeURIComponent(sym)}&interval=1d&count=2`)
              .then((r) => r.json()).then((j) => [sym, j]).catch(() => [sym, null])
          ));
          const add = {};
          results.forEach(([sym, j]) => {
            const c = j?.ok ? j.result?.candles : null;
            if (c && c.length >= 2) add[sym] = Number(c[1].closePrice);
            else if (c && c.length === 1) add[sym] = Number(c[0].closePrice);
          });
          prevCloseRef.current = { ...prevCloseRef.current, ...add };
          setPrevClose({ ...prevCloseRef.current });
        }
      }

      const acc = await fetch(`/api/toss/accounts`).then((r) => r.json());
      const seq = acc.ok && acc.result?.[0]?.accountSeq;
      setAccountSeq(seq ?? null);

      if (seq != null) {
        const [hd, bp, od] = await Promise.all([
          fetch(`/api/toss/holdings?accountSeq=${seq}`).then((r) => r.json()),
          fetch(`/api/toss/buying-power?accountSeq=${seq}&currency=KRW`).then((r) => r.json()),
          fetch(`/api/toss/orders?accountSeq=${seq}&status=OPEN`).then((r) => r.json()),
        ]);
        setHoldings(hd.ok ? hd.result : null);
        setBuyingPower(bp.ok ? bp.result : null);
        setOpenOrders(od.ok ? od.result || [] : []);
      } else {
        setHoldings(null); setBuyingPower(null); setOpenOrders([]);
      }

      setUpdatedAt(new Date());
      setStatus("ok");
    } catch (e) {
      setErrorMsg(String(e.message ?? e));
      setStatus("error");
    }
  }, [watchInput]);

  const loadRef = useRef(load);
  useEffect(() => { loadRef.current = load; }, [load]);
  useEffect(() => { load(); }, []);

  useEffect(() => {
    if (!refreshSec) return;
    const id = setInterval(() => loadRef.current(), refreshSec * 1000);
    return () => clearInterval(id);
  }, [refreshSec]);

  const runSearch = () => {
    try { localStorage.setItem(WATCH_KEY, watchInput); } catch {}
    load();
  };
  const changeRefresh = (sec) => {
    setRefreshSec(sec);
    try { localStorage.setItem(REFRESH_KEY, String(sec)); } catch {}
  };
  const toggleHideHoldings = () => {
    setHideHoldings((v) => {
      const next = !v;
      try { localStorage.setItem(HIDE_KEY, next ? "1" : "0"); } catch {}
      return next;
    });
  };
  const moveBlock = (id, dir) => {
    setOrder((arr) => {
      const i = arr.indexOf(id), j = i + dir;
      if (i < 0 || j < 0 || j >= arr.length) return arr;
      const next = [...arr];
      [next[i], next[j]] = [next[j], next[i]];
      try { localStorage.setItem(ORDER_KEY, JSON.stringify(next)); } catch {}
      return next;
    });
  };

  const orderValid =
    order_.symbol.trim() &&
    Number(order_.quantity) > 0 &&
    (order_.orderType === "MARKET" || Number(order_.price) > 0);

  const submitOrder = async () => {
    if (!accountSeq) { setOrderMsg({ ok: false, text: "계좌를 찾을 수 없습니다." }); setConfirming(false); return; }
    setPlacing(true);
    setOrderMsg(null);
    const payload = {
      clientOrderId: `web-${Date.now()}`,
      symbol: order_.symbol.trim().toUpperCase(),
      side: order_.side,
      orderType: order_.orderType,
      quantity: String(order_.quantity),
    };
    if (order_.orderType === "LIMIT") payload.price = String(order_.price);
    try {
      const res = await fetch(`/api/toss/orders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accountSeq, order: payload }),
      }).then((r) => r.json());
      if (res.ok) {
        setOrderMsg({ ok: true, text: "주문이 접수되었습니다." });
        setOrder_((o) => ({ ...o, quantity: "", price: "" }));
        load();
      } else if (res.reason === "orders-disabled") {
        setOrderMsg({ ok: false, text: "주문 기능이 꺼져 있습니다. .env.local 에 TOSS_ENABLE_ORDERS=true 추가 후 서버를 재시작하세요." });
      } else {
        setOrderMsg({ ok: false, text: res.message || res.reason || "주문 실패" });
      }
    } catch (e) {
      setOrderMsg({ ok: false, text: String(e.message ?? e) });
    } finally {
      setPlacing(false);
      setConfirming(false);
    }
  };

  const cancel = async (orderId) => {
    if (!accountSeq) return;
    const res = await fetch(`/api/toss/orders/${orderId}/cancel?accountSeq=${accountSeq}`, { method: "POST" }).then((r) => r.json());
    if (res.ok) { setOrderMsg({ ok: true, text: "주문을 취소했습니다." }); load(); }
    else if (res.reason === "orders-disabled") setOrderMsg({ ok: false, text: "주문 기능이 꺼져 있습니다 (TOSS_ENABLE_ORDERS)." });
    else setOrderMsg({ ok: false, text: res.message || res.reason || "취소 실패" });
  };

  // ── 블록별 렌더 (내용 없으면 null) ──────────────────
  function blockNode(id) {
    if (id === "summary") {
      if (!holdings) return null;
      return (
        <div className="grid sm:grid-cols-4 gap-3">
          <Card className="p-4">
            <p className="text-xs text-slate-400">평가금액</p>
            <p className="text-base font-bold text-slate-800 mt-1">{money(holdings.marketValue?.amount?.krw, "KRW")}</p>
            <p className="text-sm font-semibold text-slate-500">{money(holdings.marketValue?.amount?.usd, "USD")}</p>
          </Card>
          <Card className="p-4">
            <p className="text-xs text-slate-400">매입금액</p>
            <p className="text-base font-bold text-slate-800 mt-1">{money(holdings.totalPurchaseAmount?.krw, "KRW")}</p>
            <p className="text-sm font-semibold text-slate-500">{money(holdings.totalPurchaseAmount?.usd, "USD")}</p>
          </Card>
          <Card className="p-4">
            <p className="text-xs text-slate-400">평가손익</p>
            <p className={`text-base font-bold mt-1 ${plColor(holdings.profitLoss?.amount?.krw)}`}>{money(holdings.profitLoss?.amount?.krw, "KRW")}</p>
            <p className={`text-sm font-semibold ${plColor(holdings.profitLoss?.amount?.usd)}`}>{money(holdings.profitLoss?.amount?.usd, "USD")}</p>
          </Card>
          <Card className="p-4">
            <p className="text-xs text-slate-400">수익률 <span className="text-slate-300">· 전체 원화환산</span></p>
            <p className={`text-lg font-bold mt-1 ${plColor(holdings.profitLoss?.rate)}`}>{arrow(holdings.profitLoss?.rate)} {pct(holdings.profitLoss?.rate)}</p>
            <p className={`text-xs font-medium ${plColor(holdings.dailyProfitLoss?.rate)}`}>오늘 {pct(holdings.dailyProfitLoss?.rate)}</p>
          </Card>
        </div>
      );
    }
    if (id === "buyingPower") {
      if (!buyingPower) return null;
      return (
        <Card className="p-4 flex items-center justify-between">
          <span className="text-xs text-slate-400">매수 가능 금액 (현금)</span>
          <span className="text-sm font-bold text-slate-800">{money(buyingPower.cashBuyingPower, buyingPower.currency)}</span>
        </Card>
      );
    }
    if (id === "holdings") {
      if (!(holdings?.items?.length > 0)) return null;
      return (
        <Card className="p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-slate-700">보유 종목 <span className="text-xs font-normal text-slate-400">{holdings.items.length}개</span></h3>
            <button onClick={toggleHideHoldings} className="text-xs px-2.5 py-1 rounded-lg text-slate-500 bg-slate-100 hover:bg-slate-200 font-semibold">
              {hideHoldings ? "🙈 보기" : "👁️ 숨기기"}
            </button>
          </div>
          {hideHoldings ? (
            <p className="text-xs text-slate-400 py-6 text-center">보유 종목이 가려져 있습니다. "보기"를 눌러 표시하세요.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-slate-400 border-b border-slate-100">
                    <th className="py-2 pr-3">종목</th>
                    <th className="py-2 pr-3 text-right">수량</th>
                    <th className="py-2 pr-3 text-right">현재가</th>
                    <th className="py-2 pr-3 text-right">평가금액</th>
                    <th className="py-2 pl-3 text-right">손익률</th>
                  </tr>
                </thead>
                <tbody>
                  {holdings.items.map((it) => (
                    <tr key={it.symbol} className="border-b border-slate-50 hover:bg-slate-50/60">
                      <td className="py-2 pr-3">
                        <span className="font-semibold text-slate-800">{it.name}</span>{" "}
                        <span className="text-xs text-slate-400">{it.symbol} · {it.marketCountry}</span>
                      </td>
                      <td className="py-2 pr-3 text-right text-slate-600">{Number(it.quantity).toLocaleString()}</td>
                      <td className="py-2 pr-3 text-right text-slate-600">{money(it.lastPrice, it.currency)}</td>
                      <td className="py-2 pr-3 text-right text-slate-700">{money(it.marketValue?.amount, it.currency)}</td>
                      <td className={`py-2 pl-3 text-right font-semibold ${plColor(it.profitLoss?.rate)}`}>{arrow(it.profitLoss?.rate)} {pct(it.profitLoss?.rate)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      );
    }
    if (id === "orders_open") {
      if (!openOrders.length) return null;
      return (
        <Card className="p-4">
          <h3 className="text-sm font-bold text-slate-700 mb-3">미체결 주문 <span className="text-xs font-normal text-slate-400">{openOrders.length}건</span></h3>
          <div className="space-y-2">
            {openOrders.map((o) => (
              <div key={o.orderId} className="flex items-center justify-between text-sm border border-slate-100 rounded-lg px-3 py-2">
                <div>
                  <span className={`font-semibold ${o.side === "BUY" ? "text-rose-600" : "text-blue-600"}`}>{o.side === "BUY" ? "매수" : "매도"}</span>{" "}
                  <span className="text-slate-700">{o.symbol}</span>{" "}
                  <span className="text-xs text-slate-400">{o.orderType} · {o.quantity}주 {o.price ? `@ ${o.price}` : ""}</span>
                </div>
                <button onClick={() => cancel(o.orderId)} className="text-xs px-2.5 py-1 rounded-lg text-rose-600 bg-rose-50 hover:bg-rose-100 font-semibold">취소</button>
              </div>
            ))}
          </div>
        </Card>
      );
    }
    if (id === "order") {
      return (
        <Card className="p-4">
          <h3 className="text-sm font-bold text-slate-700 mb-3">주문 <span className="text-xs font-normal text-amber-600">실거래 · 신중히</span></h3>
          <div className="flex flex-wrap items-end gap-2">
            <div className="inline-flex rounded-lg overflow-hidden border border-slate-200">
              <button onClick={() => setOrder_((o) => ({ ...o, side: "BUY" }))} className={`px-3 py-2 text-xs font-bold ${order_.side === "BUY" ? "bg-rose-500 text-white" : "bg-white text-slate-500"}`}>매수</button>
              <button onClick={() => setOrder_((o) => ({ ...o, side: "SELL" }))} className={`px-3 py-2 text-xs font-bold ${order_.side === "SELL" ? "bg-blue-500 text-white" : "bg-white text-slate-500"}`}>매도</button>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-0.5">종목</label>
              <input value={order_.symbol} onChange={(e) => setOrder_((o) => ({ ...o, symbol: e.target.value }))} placeholder="005930 / AAPL" className="text-sm px-2.5 py-1.5 rounded-lg border border-slate-200 w-32 focus:outline-none focus:ring-2 focus:ring-brand-500/30" />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-0.5">유형</label>
              <select value={order_.orderType} onChange={(e) => setOrder_((o) => ({ ...o, orderType: e.target.value }))} className="text-sm px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white">
                <option value="LIMIT">지정가</option>
                <option value="MARKET">시장가</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-0.5">수량</label>
              <input value={order_.quantity} onChange={(e) => setOrder_((o) => ({ ...o, quantity: e.target.value }))} inputMode="decimal" placeholder="10" className="text-sm px-2.5 py-1.5 rounded-lg border border-slate-200 w-20 focus:outline-none focus:ring-2 focus:ring-brand-500/30" />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-0.5">가격</label>
              <input value={order_.price} onChange={(e) => setOrder_((o) => ({ ...o, price: e.target.value }))} disabled={order_.orderType === "MARKET"} inputMode="decimal" placeholder="70000" className="text-sm px-2.5 py-1.5 rounded-lg border border-slate-200 w-24 disabled:bg-slate-50 disabled:text-slate-300 focus:outline-none focus:ring-2 focus:ring-brand-500/30" />
            </div>
            <button onClick={() => { setOrderMsg(null); setConfirming(true); }} disabled={!orderValid} className="px-4 py-2 rounded-lg text-sm font-bold text-white bg-slate-800 hover:bg-slate-900 disabled:bg-slate-200 disabled:text-slate-400">주문</button>
          </div>
          {orderMsg && <p className={`text-xs mt-2 ${orderMsg.ok ? "text-emerald-600" : "text-rose-600"} break-all`}>{orderMsg.text}</p>}
        </Card>
      );
    }
    if (id === "watchlist") {
      return (
        <Card className="p-4">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h3 className="text-sm font-bold text-slate-700">관심종목 시세</h3>
            <div className="flex items-center gap-2">
              <input value={watchInput} onChange={(e) => setWatchInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") runSearch(); }} placeholder="005930,000660,AAPL" className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 w-48 focus:outline-none focus:ring-2 focus:ring-brand-500/30" />
              <button onClick={runSearch} className="text-xs px-2.5 py-1.5 rounded-lg bg-brand-500 text-white font-semibold hover:opacity-90">조회</button>
            </div>
          </div>
          {symbolWarn && (
            <p className="text-[11px] text-amber-600 mb-2">종목코드/티커만 인식돼요 (한글명 제외). 예: 삼성전기=009150, 삼성전자=005930, AAPL</p>
          )}
          <div className="grid sm:grid-cols-3 gap-3">
            {prices.map((p) => {
              const prev = prevClose[p.symbol];
              const chg = prev > 0 ? (Number(p.lastPrice) - prev) / prev : null;
              return (
                <div key={p.symbol} className="rounded-xl border border-slate-100 p-3 hover:border-slate-200 transition">
                  <p className="text-sm font-semibold text-slate-700 truncate">{names[p.symbol] || p.symbol}</p>
                  <p className="text-[11px] text-slate-400">{p.symbol}</p>
                  <div className="flex items-end justify-between mt-1">
                    <p className="text-lg font-bold text-slate-800">{money(p.lastPrice, p.currency)}</p>
                    {chg != null && (
                      <p className={`text-sm font-semibold ${plColor(chg)}`}>{arrow(chg)} {pct(chg)}</p>
                    )}
                  </div>
                </div>
              );
            })}
            {prices.length === 0 && status === "ok" && <p className="text-xs text-slate-400 col-span-full">표시할 종목이 없습니다.</p>}
          </div>
        </Card>
      );
    }
    if (id === "scanner") return <TossScanner />;
    return null;
  }

  return (
    <div className="space-y-4">
      <SectionTitle
        icon="📈"
        title="투자자산 (토스증권)"
        desc="관심종목 실시간 시세 · 보유 포트폴리오 · 주문 · 스캐너"
        right={
          <div className="flex items-center gap-2">
            <button onClick={() => setEditLayout((v) => !v)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${editLayout ? "bg-brand-500 text-white" : "text-slate-600 bg-slate-100 hover:bg-slate-200"}`}>
              {editLayout ? "배치 완료" : "배치 편집"}
            </button>
            <select value={refreshSec} onChange={(e) => changeRefresh(Number(e.target.value))} className="text-xs px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-600" title="자동 새로고침 주기">
              <option value={0}>자동 OFF</option>
              <option value={10}>10초</option>
              <option value={30}>30초</option>
              <option value={60}>60초</option>
            </select>
            <button onClick={load} className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 transition">
              {status === "loading" ? "불러오는 중…" : "새로고침"}
            </button>
          </div>
        }
      />

      {status === "no-credentials" && (
        <Card className="p-4">
          <p className="text-sm text-amber-700">
            토스증권 API 자격증명이 설정되지 않았습니다. <code>.env.local</code> 에 <code>TOSS_OPENAPI_CLIENT_ID</code> / <code>TOSS_OPENAPI_CLIENT_SECRET</code> 를 채우고 서버를 재시작하세요.
          </p>
        </Card>
      )}
      {status === "error" && <Card className="p-4"><p className="text-sm text-rose-600 break-all">오류: {errorMsg}</p></Card>}

      {editLayout && (
        <p className="text-[11px] text-slate-400">↑ ↓ 버튼으로 섹션 순서를 바꾸세요. 순서는 자동 저장됩니다.</p>
      )}

      {/* 재배치 가능한 블록들 */}
      {order.map((id, idx) => {
        const def = BLOCKS.find((b) => b.id === id);
        const node = blockNode(id);
        if (!editLayout && !node) return null;
        return (
          <div key={id}>
            {editLayout && (
              <div className="flex items-center justify-between px-1 mb-1">
                <span className="text-[11px] font-semibold text-slate-400">{def?.label || id}</span>
                <div className="flex gap-1">
                  <button onClick={() => moveBlock(id, -1)} disabled={idx === 0}
                    className="w-6 h-6 rounded text-xs bg-slate-100 hover:bg-slate-200 disabled:opacity-30">↑</button>
                  <button onClick={() => moveBlock(id, 1)} disabled={idx === order.length - 1}
                    className="w-6 h-6 rounded text-xs bg-slate-100 hover:bg-slate-200 disabled:opacity-30">↓</button>
                </div>
              </div>
            )}
            {node || (editLayout && <div className="rounded-xl border border-dashed border-slate-200 p-3 text-[11px] text-slate-300 text-center">표시할 내용 없음</div>)}
          </div>
        );
      })}

      {updatedAt && (
        <p className="text-[11px] text-slate-400 text-right">
          업데이트: {updatedAt.toLocaleTimeString("ko-KR")}{refreshSec ? ` · 자동 ${refreshSec}초` : ""}
        </p>
      )}

      {/* 주문 확인 모달 */}
      {confirming && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setConfirming(false)}>
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm p-5" onClick={(e) => e.stopPropagation()}>
            <h4 className="text-base font-bold text-slate-800 mb-1">주문 확인</h4>
            <p className="text-xs text-amber-600 mb-4">⚠️ 실제 계좌로 주문이 전송됩니다.</p>
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between"><span className="text-slate-400">구분</span><span className={`font-bold ${order_.side === "BUY" ? "text-rose-600" : "text-blue-600"}`}>{order_.side === "BUY" ? "매수" : "매도"}</span></div>
              <div className="flex justify-between"><span className="text-slate-400">종목</span><span className="font-semibold text-slate-800">{order_.symbol.toUpperCase()}</span></div>
              <div className="flex justify-between"><span className="text-slate-400">유형</span><span className="text-slate-700">{order_.orderType === "LIMIT" ? "지정가" : "시장가"}</span></div>
              <div className="flex justify-between"><span className="text-slate-400">수량</span><span className="text-slate-700">{order_.quantity}</span></div>
              {order_.orderType === "LIMIT" && <div className="flex justify-between"><span className="text-slate-400">가격</span><span className="text-slate-700">{order_.price}</span></div>}
            </div>
            <div className="flex gap-2 mt-5">
              <button onClick={() => setConfirming(false)} className="flex-1 py-2 rounded-lg text-sm font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200">취소</button>
              <button onClick={submitOrder} disabled={placing} className={`flex-1 py-2 rounded-lg text-sm font-bold text-white ${order_.side === "BUY" ? "bg-rose-500 hover:bg-rose-600" : "bg-blue-500 hover:bg-blue-600"} disabled:opacity-60`}>
                {placing ? "전송 중…" : `${order_.side === "BUY" ? "매수" : "매도"} 주문`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
