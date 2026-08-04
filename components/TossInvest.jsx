"use client";

// 토스증권 Open API 연동 위젯.
// 관심종목 실시간 시세 + 보유 포트폴리오 요약 + 매수가능금액.
// 데이터는 서버 라우트(/api/toss/*)를 통해서만 받아오며 client_secret 은 노출되지 않습니다.

import { useCallback, useEffect, useState } from "react";
import { Card, SectionTitle } from "./ui";

const DEFAULT_WATCHLIST = "005930,000660,AAPL";

// 문자열 금액을 통화별로 포맷.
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

// 손익 부호에 따른 색상 (상승=빨강, 하락=파랑 — 국내 관행)
function plColor(v) {
  const n = Number(v);
  if (n > 0) return "text-rose-600";
  if (n < 0) return "text-blue-600";
  return "text-slate-500";
}

export default function TossInvest() {
  const [watchInput, setWatchInput] = useState(DEFAULT_WATCHLIST);
  const [prices, setPrices] = useState([]);
  const [holdings, setHoldings] = useState(null);
  const [buyingPower, setBuyingPower] = useState(null);
  const [status, setStatus] = useState("idle"); // idle | loading | ok | no-credentials | error
  const [errorMsg, setErrorMsg] = useState("");
  const [updatedAt, setUpdatedAt] = useState(null);

  const load = useCallback(async () => {
    setStatus("loading");
    setErrorMsg("");
    try {
      // 1) 시세
      const pr = await fetch(`/api/toss/prices?symbols=${encodeURIComponent(watchInput)}`).then((r) => r.json());
      if (!pr.ok) {
        if (pr.reason === "no-credentials") { setStatus("no-credentials"); return; }
        throw new Error(pr.message || pr.reason || "시세 조회 실패");
      }
      setPrices(pr.result || []);

      // 2) 계좌 자동 탐지 → 첫 계좌
      const acc = await fetch(`/api/toss/accounts`).then((r) => r.json());
      const accountSeq = acc.ok && acc.result?.[0]?.accountSeq;

      // 3) 보유주식 + 매수가능금액 (계좌 있을 때만)
      if (accountSeq != null) {
        const [hd, bp] = await Promise.all([
          fetch(`/api/toss/holdings?accountSeq=${accountSeq}`).then((r) => r.json()),
          fetch(`/api/toss/buying-power?accountSeq=${accountSeq}&currency=KRW`).then((r) => r.json()),
        ]);
        setHoldings(hd.ok ? hd.result : null);
        setBuyingPower(bp.ok ? bp.result : null);
      } else {
        setHoldings(null);
        setBuyingPower(null);
      }

      setUpdatedAt(new Date());
      setStatus("ok");
    } catch (e) {
      setErrorMsg(String(e.message ?? e));
      setStatus("error");
    }
  }, [watchInput]);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="space-y-4">
      <SectionTitle
        icon="📈"
        title="투자자산 (토스증권)"
        desc="관심종목 실시간 시세 · 보유 포트폴리오 · 매수 가능 금액"
        right={
          <button
            onClick={load}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 transition"
          >
            {status === "loading" ? "불러오는 중…" : "새로고침"}
          </button>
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
        <Card className="p-4">
          <p className="text-sm text-rose-600 break-all">오류: {errorMsg}</p>
        </Card>
      )}

      {/* 포트폴리오 요약 — 토스 API는 국내(KRW)·해외(USD)를 분리해서 제공 */}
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
            <p className={`text-base font-bold mt-1 ${plColor(holdings.profitLoss?.amount?.krw)}`}>
              {money(holdings.profitLoss?.amount?.krw, "KRW")}
            </p>
            <p className={`text-sm font-semibold ${plColor(holdings.profitLoss?.amount?.usd)}`}>
              {money(holdings.profitLoss?.amount?.usd, "USD")}
            </p>
          </Card>
          <Card className="p-4">
            <p className="text-xs text-slate-400">수익률 <span className="text-slate-300">· 전체 원화환산</span></p>
            <p className={`text-lg font-bold mt-1 ${plColor(holdings.profitLoss?.rate)}`}>
              {pct(holdings.profitLoss?.rate)}
            </p>
            <p className={`text-xs font-medium ${plColor(holdings.dailyProfitLoss?.rate)}`}>
              오늘 {pct(holdings.dailyProfitLoss?.rate)}
            </p>
          </Card>
        </div>
      )}

      {buyingPower && (
        <Card className="p-4">
          <span className="text-xs text-slate-400">매수 가능 금액 (현금)</span>{" "}
          <span className="text-sm font-bold text-slate-800">{money(buyingPower.cashBuyingPower, buyingPower.currency)}</span>
        </Card>
      )}

      {/* 보유 종목 */}
      {holdings?.items?.length > 0 && (
        <Card className="p-4">
          <h3 className="text-sm font-bold text-slate-700 mb-3">보유 종목</h3>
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
                  <tr key={it.symbol} className="border-b border-slate-50">
                    <td className="py-2 pr-3">
                      <span className="font-semibold text-slate-800">{it.name}</span>{" "}
                      <span className="text-xs text-slate-400">{it.symbol} · {it.marketCountry}</span>
                    </td>
                    <td className="py-2 pr-3 text-right text-slate-600">{Number(it.quantity).toLocaleString()}</td>
                    <td className="py-2 pr-3 text-right text-slate-600">{money(it.lastPrice, it.currency)}</td>
                    <td className="py-2 pr-3 text-right text-slate-700">{money(it.marketValue?.amount, it.currency)}</td>
                    <td className={`py-2 pl-3 text-right font-semibold ${plColor(it.profitLoss?.rate)}`}>{pct(it.profitLoss?.rate)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* 관심종목 시세 */}
      <Card className="p-4">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h3 className="text-sm font-bold text-slate-700">관심종목 시세</h3>
          <div className="flex items-center gap-2">
            <input
              value={watchInput}
              onChange={(e) => setWatchInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") load(); }}
              placeholder="005930,000660,AAPL"
              className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 w-48 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
            />
            <button onClick={load} className="text-xs px-2.5 py-1.5 rounded-lg bg-brand-500 text-white font-semibold hover:opacity-90">
              조회
            </button>
          </div>
        </div>
        <div className="grid sm:grid-cols-3 gap-3">
          {prices.map((p) => (
            <div key={p.symbol} className="rounded-xl border border-slate-100 p-3">
              <p className="text-xs text-slate-400">{p.symbol}</p>
              <p className="text-lg font-bold text-slate-800 mt-1">{money(p.lastPrice, p.currency)}</p>
            </div>
          ))}
          {prices.length === 0 && status === "ok" && (
            <p className="text-xs text-slate-400 col-span-full">표시할 종목이 없습니다.</p>
          )}
        </div>
      </Card>

      {updatedAt && (
        <p className="text-[11px] text-slate-400 text-right">
          업데이트: {updatedAt.toLocaleTimeString("ko-KR")}
        </p>
      )}
    </div>
  );
}
