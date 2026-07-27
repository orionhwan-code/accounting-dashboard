"use client";

import { useState } from "react";
import { Card, SectionTitle } from "./ui";
import { auditEngagements, AUDIT_STAGES, auditSummary } from "@/lib/auditData";

const num = (n) => (n || 0).toLocaleString("ko-KR");
const INCHARGE_COLORS = ["bg-blue-500", "bg-emerald-500", "bg-violet-500", "bg-amber-500", "bg-rose-500"];

function Kpi({ label, value, sub, icon, accent }) {
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between">
        <span className="text-sm text-slate-500">{label}</span>
        <span className={`text-lg ${accent}`} aria-hidden>{icon}</span>
      </div>
      <div className="mt-3 text-2xl sm:text-3xl font-extrabold text-slate-900 tabular-nums">{value}</div>
      {sub && <div className="text-xs text-slate-400 mt-1">{sub}</div>}
    </Card>
  );
}

export default function AuditStatus() {
  const [incharge, setIncharge] = useState("전체");
  const [q, setQ] = useState("");

  const s = auditSummary(auditEngagements);
  const inchargeList = Object.keys(s.byIncharge);

  let rows = auditEngagements;
  if (incharge !== "전체") rows = rows.filter((r) => r.incharge === incharge);
  if (q.trim()) rows = rows.filter((r) => r.name.includes(q.trim()));

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
        <Kpi label="총 감사계약" value={`${s.total} 건`} icon="📑" accent="text-brand-500" />
        <Kpi label="총 수임료" value={num(s.totalFee)} sub="단위: 원본 파일 기준" icon="💰" accent="text-emerald-500" />
        <Kpi label="총 예상 투입시간" value={`${num(s.totalEst)} h`} sub="'26 예상 기준" icon="⏱️" accent="text-sky-500" />
        <Kpi label="EQCR 대상" value={`${s.eqcrCount} 건`} icon="🔎" accent="text-violet-500" />
        <Kpi label="감사의견 확정" value={`${s.opinionFixed} / ${s.total}`} sub="확정 / 전체" icon="✅" accent="text-teal-500" />
        <Kpi label="계속 / 신규" value={<>{s.contCount}<span className="text-lg text-slate-300"> / </span><span className="text-amber-600">{s.newCount}</span></>} icon="🔄" accent="text-amber-500" />
      </div>

      <Card className="p-5">
        <SectionTitle
          icon="🗂️"
          title="감사 진행현황"
          desc={`담당이사 ${Object.keys(s.byEp).join(", ")} · 인차지별 배정 및 계약 현황`}
          right={
            <input className="ed-input !w-40 !text-sm" placeholder="회사명 검색" value={q} onChange={(e) => setQ(e.target.value)} />
          }
        />

        <div className="flex flex-wrap gap-1.5 mb-4">
          <button onClick={() => setIncharge("전체")} className={`px-3 py-1 rounded-lg text-xs font-medium ${incharge === "전체" ? "bg-brand-500 text-white" : "bg-slate-100 text-slate-500 hover:bg-slate-200"}`}>
            전체 {auditEngagements.length}
          </button>
          {inchargeList.map((name, i) => (
            <button key={name} onClick={() => setIncharge(name)} className={`px-3 py-1 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 ${incharge === name ? "bg-brand-500 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}>
              <span className={`w-2 h-2 rounded-full ${INCHARGE_COLORS[i % INCHARGE_COLORS.length]}`} />
              {name} {s.byIncharge[name]}
            </button>
          ))}
        </div>

        <div className="overflow-x-auto -mx-1">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-slate-400 border-b border-slate-100">
                <th className="font-medium py-2 px-2">회사명</th>
                <th className="font-medium py-2 px-2 whitespace-nowrap">구분</th>
                <th className="font-medium py-2 px-2 whitespace-nowrap">담당이사</th>
                <th className="font-medium py-2 px-2 whitespace-nowrap">인차지</th>
                <th className="font-medium py-2 px-2 text-center whitespace-nowrap">EQCR</th>
                <th className="font-medium py-2 px-2 text-right whitespace-nowrap">보수</th>
                <th className="font-medium py-2 px-2 text-right whitespace-nowrap">예상시간</th>
                <th className="font-medium py-2 px-2 whitespace-nowrap">진행단계</th>
                <th className="font-medium py-2 px-2 whitespace-nowrap">감사의견</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const prog = Math.round(((r.stagesDone?.length || 0) / AUDIT_STAGES.length) * 100);
                return (
                  <tr key={r.id} className="border-b border-slate-50 hover:bg-slate-50/70">
                    <td className="py-2.5 px-2 font-semibold text-slate-800 whitespace-nowrap">{r.name}</td>
                    <td className="py-2.5 px-2 whitespace-nowrap">
                      <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-md ${r.cont === "신규" ? "bg-amber-50 text-amber-700" : "bg-slate-100 text-slate-500"}`}>{r.cont}</span>
                    </td>
                    <td className="py-2.5 px-2 text-slate-500 whitespace-nowrap">{r.ep}</td>
                    <td className="py-2.5 px-2 text-slate-600 whitespace-nowrap">{r.incharge}</td>
                    <td className="py-2.5 px-2 text-center">
                      {r.eqcr === "Y" ? <span className="text-[11px] font-bold text-violet-700 bg-violet-50 px-2 py-0.5 rounded">Y</span> : <span className="text-slate-300">–</span>}
                    </td>
                    <td className="py-2.5 px-2 text-right tabular-nums text-slate-700 font-medium whitespace-nowrap">{num(r.fee)}</td>
                    <td className="py-2.5 px-2 text-right tabular-nums text-slate-500 whitespace-nowrap">{r.est26 ? `${num(r.est26)}h` : "–"}</td>
                    <td className="py-2.5 px-2 whitespace-nowrap min-w-[110px]">
                      <div className="flex items-center gap-2">
                        <div className="w-14 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                          <div className="h-full bg-brand-500" style={{ width: `${prog}%` }} />
                        </div>
                        <span className="text-[11px] text-slate-400">{r.stagesDone?.length ? `${r.stagesDone.length}/${AUDIT_STAGES.length}` : "계약완료"}</span>
                      </div>
                    </td>
                    <td className="py-2.5 px-2 whitespace-nowrap">
                      {r.opinionFixed ? (
                        <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">확정 · {r.opinion}</span>
                      ) : (
                        <span className="text-[11px] font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded">미확정</span>
                      )}
                    </td>
                  </tr>
                );
              })}
              {rows.length === 0 && (
                <tr><td colSpan={9} className="py-8 text-center text-slate-400">검색 결과가 없습니다.</td></tr>
              )}
            </tbody>
          </table>
        </div>

        <p className="text-xs text-slate-400 mt-4">
          총 {rows.length}개사 표시 · 출처: 업로드한 2026년 스케줄 파일
        </p>
      </Card>
    </div>
  );
}
