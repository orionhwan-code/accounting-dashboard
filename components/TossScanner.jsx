"use client";

// 토스 시그널 스캐너 (드라이런 · 주문 없음).
// 후보 종목 풀을 감시하여 "거래량 급증 + 매도잔량 많음 → 매수 신호" 조건을 계산해 표시합니다.
// 시장 전체 스크리닝이 아니라, 내가 지정한 후보군만 감시합니다 (공식 API 한계).

import { useCallback, useEffect, useRef, useState } from "react";
import { Card, SectionTitle } from "./ui";

const DEFAULT_POOL = "005930,000660,SOXL,QLD,TQQQ,NVDA,TSLA,AAPL";
const POOL_KEY = "toss_scan_pool";
const PARAM_KEY = "toss_scan_params";

const fmtNum = (v, d = 0) => {
  const n = Number(v);
  if (!isFinite(n)) return "-";
  return n.toLocaleString("ko-KR", { minimumFractionDigits: d, maximumFractionDigits: d });
};
const money = (v, cur) => {
  const n = Number(v);
  if (!isFinite(n)) return "-";
  return cur === "USD" ? `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : `${Math.round(n).toLocaleString("ko-KR")}`;
};
const ratio = (v) => (v == null || !isFinite(v) ? "-" : `${Number(v).toFixed(1)}×`);

export default function TossScanner() {
  const [pool, setPool] = useState(DEFAULT_POOL);
  const [volMult, setVolMult] = useState(3);
  const [askRatio, setAskRatio] = useState(2);
  const [lookback, setLookback] = useState(5);
  const [rows, setRows] = useState([]);
  const [status, setStatus] = useState("idle"); // idle | loading | ok | no-credentials | error
  const [errorMsg, setErrorMsg] = useState("");
  const [scannedAt, setScannedAt] = useState(null);
  const [autoSec, setAutoSec] = useState(0);
  const [names, setNames] = useState({});
  const namesRef = useRef({});

  // 복원
  useEffect(() => {
    try {
      const p = localStorage.getItem(POOL_KEY);
      if (p) setPool(p);
      const pr = JSON.parse(localStorage.getItem(PARAM_KEY) || "null");
      if (pr) { setVolMult(pr.volMult ?? 3); setAskRatio(pr.askRatio ?? 2); setLookback(pr.lookback ?? 5); }
    } catch {}
  }, []);

  const scan = useCallback(async () => {
    setStatus("loading"); setErrorMsg("");
    try {
      const qs = new URLSearchParams({ symbols: pool, volMult, askRatio, lookback });
      const res = await fetch(`/api/toss/scan?${qs}`).then((r) => r.json());
      if (!res.ok) {
        if (res.reason === "no-credentials") { setStatus("no-credentials"); return; }
        throw new Error(res.message || res.reason || "스캔 실패");
      }
      setRows(res.result || []);
      setScannedAt(new Date());
      setStatus("ok");

      // 한글 종목명 조회 (신규 심볼만 캐시)
      const missing = (res.result || []).map((r) => r.symbol).filter((s) => s && !namesRef.current[s]);
      if (missing.length) {
        const st = await fetch(`/api/toss/stocks?symbols=${encodeURIComponent(missing.join(","))}`).then((r) => r.json());
        if (st.ok) {
          const add = {};
          (st.result || []).forEach((x) => { if (x.name) add[x.symbol] = x.name; });
          namesRef.current = { ...namesRef.current, ...add };
          setNames({ ...namesRef.current });
        }
      }
    } catch (e) {
      setErrorMsg(String(e.message ?? e)); setStatus("error");
    }
  }, [pool, volMult, askRatio, lookback]);

  const scanRef = useRef(scan);
  useEffect(() => { scanRef.current = scan; }, [scan]);
  useEffect(() => {
    if (!autoSec) return;
    const id = setInterval(() => scanRef.current(), autoSec * 1000);
    return () => clearInterval(id);
  }, [autoSec]);

  const runScan = () => {
    try {
      localStorage.setItem(POOL_KEY, pool);
      localStorage.setItem(PARAM_KEY, JSON.stringify({ volMult, askRatio, lookback }));
    } catch {}
    scan();
  };

  const signals = rows.filter((r) => r.signal);

  return (
    <div className="space-y-4">
      <SectionTitle
        icon="🛰️"
        title="시그널 스캐너 (드라이런)"
        desc="후보군 감시 · 거래량 급증 + 매도잔량 많음 → 매수 신호 · 주문 없음"
        right={
          <div className="flex items-center gap-2">
            <select value={autoSec} onChange={(e) => setAutoSec(Number(e.target.value))}
              className="text-xs px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-600" title="자동 스캔 주기">
              <option value={0}>자동 OFF</option>
              <option value={30}>30초</option>
              <option value={60}>60초</option>
            </select>
            <button onClick={runScan} className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-slate-800 hover:bg-slate-900">
              {status === "loading" ? "스캔 중…" : "스캔"}
            </button>
          </div>
        }
      />

      {/* 설정 */}
      <Card className="p-4 space-y-3">
        <div>
          <label className="block text-[11px] text-slate-400 mb-1">감시 종목 (콤마 구분, 최대 30 · 국내 6자리 / 미국 티커)</label>
          <textarea value={pool} onChange={(e) => setPool(e.target.value)} rows={2}
            className="w-full text-sm px-2.5 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-500/30" />
        </div>
        <div className="flex flex-wrap gap-3">
          <label className="text-xs text-slate-500">거래량 급증 배수
            <input type="number" step="0.5" value={volMult} onChange={(e) => setVolMult(Number(e.target.value))}
              className="ml-2 w-16 text-sm px-2 py-1 rounded border border-slate-200" />
          </label>
          <label className="text-xs text-slate-500">매도/매수 잔량비
            <input type="number" step="0.5" value={askRatio} onChange={(e) => setAskRatio(Number(e.target.value))}
              className="ml-2 w-16 text-sm px-2 py-1 rounded border border-slate-200" />
          </label>
          <label className="text-xs text-slate-500">평균 분봉수
            <input type="number" step="1" value={lookback} onChange={(e) => setLookback(Number(e.target.value))}
              className="ml-2 w-16 text-sm px-2 py-1 rounded border border-slate-200" />
          </label>
        </div>
        <p className="text-[11px] text-slate-400">
          신호 조건: 현재 1분봉 거래량이 직전 {lookback}개 평균의 <b>{volMult}배 이상</b> 이고, 매도잔량이 매수잔량의 <b>{askRatio}배 이상</b>.
        </p>
      </Card>

      {status === "no-credentials" && (
        <Card className="p-4"><p className="text-sm text-amber-700">자격증명이 없습니다. .env.local 설정 후 재시작하세요.</p></Card>
      )}
      {status === "error" && (
        <Card className="p-4"><p className="text-sm text-rose-600 break-all">오류: {errorMsg}</p></Card>
      )}

      {/* 신호 요약 */}
      {status === "ok" && (
        <Card className="p-4">
          {signals.length > 0 ? (
            <p className="text-sm font-bold text-emerald-700">🔔 매수 신호 {signals.length}종목: {signals.map((s) => s.symbol).join(", ")}</p>
          ) : (
            <p className="text-sm text-slate-500">현재 신호 종목 없음. (조건을 만족하는 종목이 없거나 장 마감/거래 한산)</p>
          )}
          {rows.some((r) => r.note === "error") && (
            <p className="text-[11px] text-rose-600 break-all mt-2">
              조회 오류: {rows.find((r) => r.note === "error")?.message || "알 수 없음"}
            </p>
          )}
        </Card>
      )}

      {/* 결과 표 */}
      {rows.length > 0 && (
        <Card className="p-4">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-400 border-b border-slate-100">
                  <th className="py-2 pr-3">종목</th>
                  <th className="py-2 pr-3 text-right">현재가</th>
                  <th className="py-2 pr-3 text-right">거래량 급증</th>
                  <th className="py-2 pr-3 text-right">매도/매수 잔량</th>
                  <th className="py-2 pr-3 text-right">거래대금(분)</th>
                  <th className="py-2 pl-3 text-center">신호</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.symbol} className={`border-b border-slate-50 ${r.signal ? "bg-emerald-50/60" : ""}`}>
                    <td className="py-2 pr-3">
                      <span className="font-semibold text-slate-800">{names[r.symbol] || r.symbol}</span>
                      {names[r.symbol] && <span className="ml-1 text-[11px] text-slate-400">{r.symbol}</span>}
                      {r.note && <span className="ml-1 text-[11px] text-slate-400">({r.note === "no-data" ? "데이터없음" : "오류"})</span>}
                    </td>
                    <td className="py-2 pr-3 text-right text-slate-600">{r.close != null ? money(r.close, r.currency) : "-"}</td>
                    <td className={`py-2 pr-3 text-right font-semibold ${r.volSurge >= volMult ? "text-rose-600" : "text-slate-500"}`}>{ratio(r.volSurge)}</td>
                    <td className={`py-2 pr-3 text-right ${r.askBid >= askRatio ? "text-rose-600 font-semibold" : "text-slate-500"}`}>{ratio(r.askBid)}</td>
                    <td className="py-2 pr-3 text-right text-slate-500">{r.tradeValue ? fmtNum(r.tradeValue) : "-"}</td>
                    <td className="py-2 pl-3 text-center">{r.signal ? <span className="text-emerald-600 font-bold">🔔 매수</span> : <span className="text-slate-300">-</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {scannedAt && (
        <p className="text-[11px] text-slate-400 text-right">
          스캔: {scannedAt.toLocaleTimeString("ko-KR")}{autoSec ? ` · 자동 ${autoSec}초` : ""} · 드라이런(주문 없음)
        </p>
      )}
    </div>
  );
}
