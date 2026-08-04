"use client";

// 토스증권 Open API 연동 위젯.
// 관심종목 실시간 시세 + 보유 포트폴리오 + 매수가능금액 + 주문(매수/매도/취소).
// 데이터는 서버 라우트(/api/toss/*)를 통해서만 받아오며 client_secret 은 노출되지 않습니다.

import { useCallback, useEffect, useRef, useState } from "react";
import { Card, SectionTitle } from "./ui";

const DEFAULT_WATCHLIST = "005930,000660,AAPL";
const WATCH_KEY = "toss_watchlist";
const REFRESH_KEY = "toss_refresh_sec";
const HIDE_KEY = "toss_hide_holdings";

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
// 상승=빨강 / 하락=파랑 (국내 관행)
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
  const [status, setStatus] = useState("idle"); // idle | loading | ok | no-credentials | error
  const [errorMsg, setErrorMsg] = useState("");
  const [updatedAt, setUpdatedAt] = useState(null);
  const [refreshSec, setRefreshSec] = useState(0); // 0=off
  const [names, setNames] = useState({}); // symbol -> 한글 종목명
  const namesRef = useRef({});
  const [hideHoldings, setHideHoldings] = useState(false); // 보유 종목 블라인드

  // 주문 폼
  const [order, setOrder] = useState({ side: "BUY", symbol: "", orderType: "LIMIT", quantity: "", price: "" });
  const [confirming, setConfirming] = useState(false);
  const [orderMsg, setOrderMsg] = useState(null); // { ok, text }
  const [placing, setPlacing] = useState(false);

  // 저장된 관심종목/새로고침 주기 복원 (최초 1회)
  useEffect(() => {
    try {
      const w = localStorage.getItem(WATCH_KEY);
      if (w) setWatchInput(w);
      const r = localStorage.getItem(REFRESH_KEY);
      if (r) setRefreshSec(Number(r) || 0);
      if (localStorage.getItem(HIDE_KEY) === "1") setHideHoldings(true);
    } catch {}
  }, []);

  const load = useCallback(async () => {
    setStatus("loading");
    setErrorMsg("");
    try {
      const pr = await fetch(`/api/toss/prices?symbols=${encodeURIComponent(watchInput)}`).then((r) => r.json());
      if (!pr.ok) {
        if (pr.reason === "no-credentials") { setStatus("no-credentials"); return; }
        throw new Error(pr.message || pr.reason || "시세 조회 실패");
      }
      setPrices(pr.result || []);

      // 관심종목 한글명 조회 (아직 이름 없는 심볼만 — 자동 새로고침 시 재요청 안 함)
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

  // 최신 load 참조 (인터벌이 stale 클로저 잡지 않도록)
  const loadRef = useRef(load);
  useEffect(() => { loadRef.current = load; }, [load]);

  useEffect(() => { load(); }, []); // 최초 로드

  // 자동 새로고침
  useEffect(() => {
    if (!refreshSec) return;
    const id = setInterval(() => loadRef.current(), refreshSec * 1000);
    return () => clearInterval(id);
  }, [refreshSec]);

  // 관심종목 조회 + 저장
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

  // 주문 유효성
  const orderValid =
    order.symbol.trim() &&
    Number(order.quantity) > 0 &&
    (order.orderType === "MARKET" || Number(order.price) > 0);

  const submitOrder = async () => {
    if (!accountSeq) { setOrderMsg({ ok: false, text: "계좌를 찾을 수 없습니다." }); setConfirming(false); return; }
    setPlacing(true);
    setOrderMsg(null);
    const payload = {
      clientOrderId: `web-${Date.now()}`,
      symbol: order.symbol.trim().toUpperCase(),
      side: order.side,
      orderType: order.orderType,
      quantity: String(order.quantity),
    };
    if (order.orderType === "LIMIT") payload.price = String(order.price);

    try {
      const res = await fetch(`/api/toss/orders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accountSeq, order: payload }),
      }).then((r) => r.json());

      if (res.ok) {
        setOrderMsg({ ok: true, text: "주문이 접수되었습니다." });
        setOrder((o) => ({ ...o, quantity: "", price: "" }));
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

  return (
    <div className="space-y-4">
      <SectionTitle
        icon="📈"
        title="투자자산 (토스증권)"
        desc="관심종목 실시간 시세 · 보유 포트폴리오 · 주문"
        right={
          <div className="flex items-center gap-2">
            <select
              value={refreshSec}
              onChange={(e) => changeRefresh(Number(e.target.value))}
              className="text-xs px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-600"
              title="자동 새로고침 주기"
            >
              <option value={0}>자동 OFF</option>
              <option value={10}>10초</option>
              <option value={30}>30초</option>
              <option value={60}>60초</option>
            </select>
            <button
              onClick={load}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 transition"
            >
              {status === "loading" ? "불러오는 중…" : "새로고침"}
            </button>
          </div>
        }
      />

      {status === "no-credentials" && (
        <Card className="p-4">
          <p className="text-sm text-amber-700">
            토스증권 API 자격증명이 설정되지 않았습니다. <code>.env.local</code> 에{" "}
            <code>TOSS_OPENAPI_CLIENT_ID</code> / <code>TOSS_OPENAPI_CLIENT_SECRET</code> 를 채우고 서버를 재시작하세요.
          </p>
        </Card>
      )}
      {status === "error" && (
        <Card className="p-4"><p className="text-sm text-rose-600 break-all">오류: {errorMsg}</p></Card>
      )}

      {/* 포트폴리오 요약 — 국내(KRW)·해외(USD) 분리 */}
      {holdings && (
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
            <p className={`text-lg font-bold mt-1 ${plColor(holdings.profitLoss?.rate)}`}>
              {arrow(holdings.profitLoss?.rate)} {pct(holdings.profitLoss?.rate)}
            </p>
            <p className={`text-xs font-medium ${plColor(holdings.dailyProfitLoss?.rate)}`}>오늘 {pct(holdings.dailyProfitLoss?.rate)}</p>
          </Card>
        </div>
      )}

      {buyingPower && (
        <Card className="p-4 flex items-center justify-between">
          <span className="text-xs text-slate-400">매수 가능 금액 (현금)</span>
          <span className="text-sm font-bold text-slate-800">{money(buyingPower.cashBuyingPower, buyingPower.currency)}</span>
        </Card>
      )}

      {/* 보유 종목 */}
      {holdings?.items?.length > 0 && (
        <Card className="p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-slate-700">보유 종목 <span className="text-xs font-normal text-slate-400">{holdings.items.length}개</span></h3>
            <button onClick={toggleHideHoldings}
              className="text-xs px-2.5 py-1 rounded-lg text-slate-500 bg-slate-100 hover:bg-slate-200 font-semibold">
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
      )}

      {/* 미체결 주문 */}
      {openOrders.length > 0 && (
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
      )}

      {/* 주문 */}
      <Card className="p-4">
        <h3 className="text-sm font-bold text-slate-700 mb-3">주문 <span className="text-xs font-normal text-amber-600">실거래 · 신중히</span></h3>
        <div className="flex flex-wrap items-end gap-2">
          <div className="inline-flex rounded-lg overflow-hidden border border-slate-200">
            <button onClick={() => setOrder((o) => ({ ...o, side: "BUY" }))}
              className={`px-3 py-2 text-xs font-bold ${order.side === "BUY" ? "bg-rose-500 text-white" : "bg-white text-slate-500"}`}>매수</button>
            <button onClick={() => setOrder((o) => ({ ...o, side: "SELL" }))}
              className={`px-3 py-2 text-xs font-bold ${order.side === "SELL" ? "bg-blue-500 text-white" : "bg-white text-slate-500"}`}>매도</button>
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-0.5">종목</label>
            <input value={order.symbol} onChange={(e) => setOrder((o) => ({ ...o, symbol: e.target.value }))}
              placeholder="005930 / AAPL" className="text-sm px-2.5 py-1.5 rounded-lg border border-slate-200 w-32 focus:outline-none focus:ring-2 focus:ring-brand-500/30" />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-0.5">유형</label>
            <select value={order.orderType} onChange={(e) => setOrder((o) => ({ ...o, orderType: e.target.value }))}
              className="text-sm px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white">
              <option value="LIMIT">지정가</option>
              <option value="MARKET">시장가</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-0.5">수량</label>
            <input value={order.quantity} onChange={(e) => setOrder((o) => ({ ...o, quantity: e.target.value }))}
              inputMode="decimal" placeholder="10" className="text-sm px-2.5 py-1.5 rounded-lg border border-slate-200 w-20 focus:outline-none focus:ring-2 focus:ring-brand-500/30" />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-0.5">가격</label>
            <input value={order.price} onChange={(e) => setOrder((o) => ({ ...o, price: e.target.value }))}
              disabled={order.orderType === "MARKET"} inputMode="decimal" placeholder="70000"
              className="text-sm px-2.5 py-1.5 rounded-lg border border-slate-200 w-24 disabled:bg-slate-50 disabled:text-slate-300 focus:outline-none focus:ring-2 focus:ring-brand-500/30" />
          </div>
          <button onClick={() => { setOrderMsg(null); setConfirming(true); }} disabled={!orderValid}
            className="px-4 py-2 rounded-lg text-sm font-bold text-white bg-slate-800 hover:bg-slate-900 disabled:bg-slate-200 disabled:text-slate-400">
            주문
          </button>
        </div>
        {orderMsg && (
          <p className={`text-xs mt-2 ${orderMsg.ok ? "text-emerald-600" : "text-rose-600"} break-all`}>{orderMsg.text}</p>
        )}
      </Card>

      {/* 관심종목 시세 */}
      <Card className="p-4">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h3 className="text-sm font-bold text-slate-700">관심종목 시세</h3>
          <div className="flex items-center gap-2">
            <input value={watchInput} onChange={(e) => setWatchInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") runSearch(); }}
              placeholder="005930,000660,AAPL" className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 w-48 focus:outline-none focus:ring-2 focus:ring-brand-500/30" />
            <button onClick={runSearch} className="text-xs px-2.5 py-1.5 rounded-lg bg-brand-500 text-white font-semibold hover:opacity-90">조회</button>
          </div>
        </div>
        <div className="grid sm:grid-cols-3 gap-3">
          {prices.map((p) => (
            <div key={p.symbol} className="rounded-xl border border-slate-100 p-3 hover:border-slate-200 transition">
              <p className="text-sm font-semibold text-slate-700 truncate">{names[p.symbol] || p.symbol}</p>
              <p className="text-[11px] text-slate-400">{p.symbol}</p>
              <p className="text-lg font-bold text-slate-800 mt-1">{money(p.lastPrice, p.currency)}</p>
            </div>
          ))}
          {prices.length === 0 && status === "ok" && <p className="text-xs text-slate-400 col-span-full">표시할 종목이 없습니다.</p>}
        </div>
      </Card>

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
              <div className="flex justify-between"><span className="text-slate-400">구분</span>
                <span className={`font-bold ${order.side === "BUY" ? "text-rose-600" : "text-blue-600"}`}>{order.side === "BUY" ? "매수" : "매도"}</span></div>
              <div className="flex justify-between"><span className="text-slate-400">종목</span><span className="font-semibold text-slate-800">{order.symbol.toUpperCase()}</span></div>
              <div className="flex justify-between"><span className="text-slate-400">유형</span><span className="text-slate-700">{order.orderType === "LIMIT" ? "지정가" : "시장가"}</span></div>
              <div className="flex justify-between"><span className="text-slate-400">수량</span><span className="text-slate-700">{order.quantity}</span></div>
              {order.orderType === "LIMIT" && (
                <div className="flex justify-between"><span className="text-slate-400">가격</span><span className="text-slate-700">{order.price}</span></div>
              )}
            </div>
            <div className="flex gap-2 mt-5">
              <button onClick={() => setConfirming(false)} className="flex-1 py-2 rounded-lg text-sm font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200">취소</button>
              <button onClick={submitOrder} disabled={placing}
                className={`flex-1 py-2 rounded-lg text-sm font-bold text-white ${order.side === "BUY" ? "bg-rose-500 hover:bg-rose-600" : "bg-blue-500 hover:bg-blue-600"} disabled:opacity-60`}>
                {placing ? "전송 중…" : `${order.side === "BUY" ? "매수" : "매도"} 주문`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
