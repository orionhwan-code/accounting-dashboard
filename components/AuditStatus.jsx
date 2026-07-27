"use client";

import { useState } from "react";
import { Card, SectionTitle } from "./ui";
import { useData } from "@/lib/store";
import { AUDIT_STAGES, auditSummary } from "@/lib/auditData";
import { EditableText, EditableNumber, EditableSelect, DeleteButton, AddButton } from "./editable";
import ExcelButton from "./ExcelButton";
import { downloadExcel } from "@/lib/exportExcel";

const num = (n) => (n || 0).toLocaleString("ko-KR");
const INCHARGE_COLORS = ["bg-blue-500", "bg-emerald-500", "bg-violet-500", "bg-amber-500", "bg-rose-500"];
const CONT_OPTS = ["계속", "신규"];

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
  const { data, edit, updateItem, addItem, removeItem } = useData();
  const list = data.audit || [];
  const [incharge, setIncharge] = useState("전체");
  const [q, setQ] = useState("");

  const s = auditSummary(list);
  const inchargeList = Object.keys(s.byIncharge);

  let rows = list;
  if (!edit && incharge !== "전체") rows = rows.filter((r) => r.incharge === incharge);
  if (!edit && q.trim()) rows = rows.filter((r) => r.name.includes(q.trim()));

  const up = (id, key) => (v) => updateItem("audit", id, key, v);
  const isFixed = (r) => !!(r.opinion && String(r.opinion).trim());

  const exportXlsx = () => {
    const out = list.map((r) => ({
      회사명: r.name, 구분: r.cont, 회계기준: r.gaap, 담당이사: r.ep, 인차지: r.incharge,
      EQCR: r.eqcr, 보수: r.fee, "예상시간(h)": r.est26, 계약일: r.contractDate,
      감사의견: isFixed(r) ? r.opinion : "미확정",
    }));
    downloadExcel("감사진행현황.xlsx", out, "감사진행현황");
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Kpi label="총 감사계약" value={`${s.total} 건`} icon="📑" accent="text-brand-500" />
        <Kpi label="총 예상 투입시간" value={`${num(s.totalEst)} h`} sub="'26 예상 기준" icon="⏱️" accent="text-sky-500" />
        <Kpi label="EQCR 대상" value={`${s.eqcrCount} 건`} icon="🔎" accent="text-violet-500" />
        <Kpi label="감사의견 확정" value={`${s.opinionFixed} / ${s.total}`} sub="확정 / 전체" icon="✅" accent="text-teal-500" />
      </div>

      <Card className="p-5">
        <SectionTitle
          icon="🗂️"
          title="감사 진행현황"
          desc={`담당이사 ${Object.keys(s.byEp).join(", ")} · 인차지별 배정 및 계약 현황`}
          right={
            <div className="flex items-center gap-2">
              <ExcelButton onClick={exportXlsx} />
              {!edit && <input className="ed-input !w-36 !text-sm" placeholder="회사명 검색" value={q} onChange={(e) => setQ(e.target.value)} />}
            </div>
          }
        />

        {!edit && (
          <div className="flex flex-wrap gap-1.5 mb-4">
            <button onClick={() => setIncharge("전체")} className={`px-3 py-1 rounded-lg text-xs font-medium ${incharge === "전체" ? "bg-brand-500 text-white" : "bg-slate-100 text-slate-500 hover:bg-slate-200"}`}>전체 {list.length}</button>
            {inchargeList.map((name, i) => (
              <button key={name} onClick={() => setIncharge(name)} className={`px-3 py-1 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 ${incharge === name ? "bg-brand-500 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}>
                <span className={`w-2 h-2 rounded-full ${INCHARGE_COLORS[i % INCHARGE_COLORS.length]}`} />{name} {s.byIncharge[name]}
              </button>
            ))}
          </div>
        )}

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
                {edit && <th className="py-2 px-2"></th>}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const prog = Math.round(((r.stagesDone?.length || 0) / AUDIT_STAGES.length) * 100);
                return (
                  <tr key={r.id} className="border-b border-slate-50 hover:bg-slate-50/70 align-top">
                    <td className="py-2.5 px-2 font-semibold text-slate-800 whitespace-nowrap min-w-[140px]">
                      <EditableText value={r.name} edit={edit} onChange={up(r.id, "name")} />
                    </td>
                    <td className="py-2.5 px-2 whitespace-nowrap">
                      <EditableSelect value={r.cont} edit={edit} options={CONT_OPTS} onChange={up(r.id, "cont")}
                        renderValue={(v) => <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-md ${v === "신규" ? "bg-amber-50 text-amber-700" : "bg-slate-100 text-slate-500"}`}>{v}</span>} />
                    </td>
                    <td className="py-2.5 px-2 text-slate-500 whitespace-nowrap"><EditableText value={r.ep} edit={edit} onChange={up(r.id, "ep")} inputClassName="!w-20" /></td>
                    <td className="py-2.5 px-2 text-slate-600 whitespace-nowrap"><EditableText value={r.incharge} edit={edit} onChange={up(r.id, "incharge")} inputClassName="!w-20" /></td>
                    <td className="py-2.5 px-2 text-center">
                      {edit ? (
                        <button type="button" onClick={() => up(r.id, "eqcr")(r.eqcr === "Y" ? "" : "Y")} className={`text-[11px] font-bold px-2 py-0.5 rounded ${r.eqcr === "Y" ? "bg-violet-100 text-violet-700" : "bg-slate-100 text-slate-400"}`}>{r.eqcr === "Y" ? "Y" : "–"}</button>
                      ) : r.eqcr === "Y" ? <span className="text-[11px] font-bold text-violet-700 bg-violet-50 px-2 py-0.5 rounded">Y</span> : <span className="text-slate-300">–</span>}
                    </td>
                    <td className="py-2.5 px-2 text-right tabular-nums text-slate-700 font-medium whitespace-nowrap">
                      {edit ? <EditableNumber value={r.fee} edit={edit} onChange={up(r.id, "fee")} /> : num(r.fee)}
                    </td>
                    <td className="py-2.5 px-2 text-right tabular-nums text-slate-500 whitespace-nowrap">
                      {edit ? <EditableNumber value={r.est26} edit={edit} onChange={up(r.id, "est26")} /> : (r.est26 ? `${num(r.est26)}h` : "–")}
                    </td>
                    <td className="py-2.5 px-2 whitespace-nowrap min-w-[110px]">
                      <div className="flex items-center gap-2">
                        <div className="w-14 h-1.5 rounded-full bg-slate-100 overflow-hidden"><div className="h-full bg-brand-500" style={{ width: `${prog}%` }} /></div>
                        <span className="text-[11px] text-slate-400">{r.stagesDone?.length ? `${r.stagesDone.length}/${AUDIT_STAGES.length}` : "계약완료"}</span>
                      </div>
                    </td>
                    <td className="py-2.5 px-2 whitespace-nowrap">
                      {edit ? (
                        <EditableText value={r.opinion} edit={edit} onChange={up(r.id, "opinion")} placeholder="예: 적정" inputClassName="!w-24 !text-xs" />
                      ) : isFixed(r) ? (
                        <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">확정 · {r.opinion}</span>
                      ) : (
                        <span className="text-[11px] font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded">미확정</span>
                      )}
                    </td>
                    {edit && <td className="py-2.5 px-2"><DeleteButton onClick={() => removeItem("audit", r.id)} /></td>}
                  </tr>
                );
              })}
              {rows.length === 0 && <tr><td colSpan={edit ? 10 : 9} className="py-8 text-center text-slate-400">검색 결과가 없습니다.</td></tr>}
            </tbody>
          </table>
        </div>

        {edit && (
          <AddButton onClick={() => addItem("audit", { name: "새 회사", cont: "계속", gaap: "일반", ep: "박권종", incharge: "", eqcr: "", fee: 0, est26: 0, contractDate: "", stagesDone: [], opinion: "" })}>
            + 감사계약 추가
          </AddButton>
        )}

        <p className="text-xs text-slate-400 mt-4">총 {rows.length}개사 · 출처: 업로드한 2026년 스케줄 파일 · 우측 하단 "편집하기"로 수정</p>
      </Card>
    </div>
  );
}
