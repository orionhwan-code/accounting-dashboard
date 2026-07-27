"use client";

import { Card, SectionTitle } from "./ui";
import { useData } from "@/lib/store";
import { OVERVIEW_STAGES } from "@/lib/overviewData";
import { EditableText, DeleteButton, AddButton } from "./editable";
import ExcelButton from "./ExcelButton";
import { downloadExcel } from "@/lib/exportExcel";

export default function AuditOverview() {
  const { data, edit, updateItem, updateNested, addItem, removeItem } = useData();
  const rows = data.overview || [];

  const exportXlsx = () => {
    const out = rows.map((r) => {
      const base = { 회사명: r.name, 인차지: r.incharge, EQCR: r.eqcr, 감사계약일: r.contractDate };
      OVERVIEW_STAGES.forEach((s) => (base[s] = r.stages?.[s] || ""));
      return base;
    });
    downloadExcel("감사총괄.xlsx", out, "감사총괄");
  };

  return (
    <Card className="p-5">
      <SectionTitle
        icon="📋"
        title="감사총괄"
        desc="회사별 감사 단계(감사계획~기말감사) 진행 일자"
        right={<ExcelButton onClick={exportXlsx} />}
      />
      <div className="overflow-x-auto -mx-1">
        <table className="w-full text-sm" style={{ minWidth: 980 }}>
          <thead>
            <tr className="text-left text-xs text-slate-400 border-b border-slate-100">
              <th className="font-medium py-2 px-2">회사명</th>
              <th className="font-medium py-2 px-2 whitespace-nowrap">인차지</th>
              <th className="font-medium py-2 px-2 text-center whitespace-nowrap">EQCR</th>
              <th className="font-medium py-2 px-2 whitespace-nowrap">감사계약일</th>
              {OVERVIEW_STAGES.map((s) => <th key={s} className="font-medium py-2 px-2 text-center whitespace-nowrap">{s}</th>)}
              <th className="font-medium py-2 px-2 whitespace-nowrap">진행</th>
              {edit && <th className="py-2 px-2"></th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const doneN = OVERVIEW_STAGES.filter((s) => r.stages?.[s]).length;
              const prog = Math.round((doneN / OVERVIEW_STAGES.length) * 100);
              return (
                <tr key={r.id} className="border-b border-slate-50 hover:bg-slate-50/70">
                  <td className="py-2 px-2 font-semibold text-slate-800 whitespace-nowrap"><EditableText value={r.name} edit={edit} onChange={(v) => updateItem("overview", r.id, "name", v)} /></td>
                  <td className="py-2 px-2 text-slate-600 whitespace-nowrap"><EditableText value={r.incharge} edit={edit} onChange={(v) => updateItem("overview", r.id, "incharge", v)} inputClassName="!w-16" /></td>
                  <td className="py-2 px-2 text-center">
                    {edit ? <button type="button" onClick={() => updateItem("overview", r.id, "eqcr", r.eqcr === "Y" ? "" : "Y")} className={`text-[11px] font-bold px-2 py-0.5 rounded ${r.eqcr === "Y" ? "bg-violet-100 text-violet-700" : "bg-slate-100 text-slate-400"}`}>{r.eqcr === "Y" ? "Y" : "–"}</button>
                      : r.eqcr === "Y" ? <span className="text-[11px] font-bold text-violet-700 bg-violet-50 px-2 py-0.5 rounded">Y</span> : <span className="text-slate-300">–</span>}
                  </td>
                  <td className="py-2 px-2 text-slate-500 whitespace-nowrap tabular-nums">{edit ? <EditableText value={r.contractDate} edit={edit} onChange={(v) => updateItem("overview", r.id, "contractDate", v)} inputClassName="!w-28 !text-xs" /> : (r.contractDate || "–")}</td>
                  {OVERVIEW_STAGES.map((s) => (
                    <td key={s} className="py-2 px-2 text-center whitespace-nowrap">
                      {edit ? (
                        <EditableText value={r.stages?.[s] || ""} edit={edit} onChange={(v) => updateNested("overview", r.id, "stages", s, v)} inputClassName="!w-20 !text-xs" placeholder="일자" />
                      ) : r.stages?.[s] ? (
                        <span className="text-[11px] text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded whitespace-nowrap">{r.stages[s]}</span>
                      ) : (
                        <span className="text-slate-200">·</span>
                      )}
                    </td>
                  ))}
                  <td className="py-2 px-2 whitespace-nowrap">
                    <div className="flex items-center gap-1.5">
                      <div className="w-12 h-1.5 rounded-full bg-slate-100 overflow-hidden"><div className="h-full bg-brand-500" style={{ width: `${prog}%` }} /></div>
                      <span className="text-[11px] text-slate-400">{doneN}/{OVERVIEW_STAGES.length}</span>
                    </div>
                  </td>
                  {edit && <td className="py-2 px-2"><DeleteButton onClick={() => removeItem("overview", r.id)} /></td>}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {edit && (
        <AddButton onClick={() => addItem("overview", { name: "새 회사", incharge: "", eqcr: "", contractDate: "", stages: Object.fromEntries(OVERVIEW_STAGES.map((s) => [s, ""])) })}>+ 회사 추가</AddButton>
      )}
      <p className="text-xs text-slate-400 mt-4">출처: "감사총괄" 시트 · 각 단계 완료 시 편집 모드에서 일자를 입력하세요.</p>
    </Card>
  );
}
