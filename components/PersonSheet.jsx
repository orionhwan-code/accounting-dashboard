"use client";

import { useState } from "react";
import { Card, SectionTitle } from "./ui";
import { useData } from "@/lib/store";
import { TIMESHEET_PERSONS } from "@/lib/timesheetData";
import { EditableNumber } from "./editable";
import ExcelButton from "./ExcelButton";
import { downloadExcel } from "@/lib/exportExcel";

const num = (n) => (n || 0).toLocaleString("ko-KR");

// 인별시트: 담당자 한 명을 골라, 그 사람의 회사별 투입시간을 보고/편집
export default function PersonSheet() {
  const { data, edit, updateNested } = useData();
  const rows = data.timesheet || [];
  const [person, setPerson] = useState(TIMESHEET_PERSONS[0]);

  const personRows = rows
    .map((r) => ({ id: r.id, name: r.name, est26: r.est26, h: r.hours?.[person] || 0 }))
    .filter((r) => edit || r.h > 0 || true); // 편집 시 전체, 보기 시도 전체 표시(0 포함)
  const total = personRows.reduce((s, r) => s + (Number(r.h) || 0), 0);
  const withHours = personRows.filter((r) => r.h > 0).length;

  const exportXlsx = () => {
    const out = personRows.map((r) => ({ 회사명: r.name, "'26예상시간": r.est26, [`${person} 투입시간`]: r.h }));
    downloadExcel(`인별시트_${person}.xlsx`, out, person);
  };

  return (
    <Card className="p-5">
      <SectionTitle
        icon="🧑‍💼"
        title="인별 시트"
        desc="담당자별 회사 투입시간 (타임시트 연동)"
        right={
          <div className="flex items-center gap-2">
            <ExcelButton onClick={exportXlsx} />
            <select className="ed-input !w-28 ed-select" value={person} onChange={(e) => setPerson(e.target.value)}>
              {TIMESHEET_PERSONS.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
          </div>
        }
      />

      <div className="flex gap-3 mb-4">
        <div className="rounded-xl bg-slate-50 px-4 py-3 flex-1">
          <div className="text-xs text-slate-500">{person} 총 투입시간</div>
          <div className="text-2xl font-extrabold text-slate-900 tabular-nums mt-1">{num(total)} h</div>
        </div>
        <div className="rounded-xl bg-slate-50 px-4 py-3 flex-1">
          <div className="text-xs text-slate-500">배정 회사 수</div>
          <div className="text-2xl font-extrabold text-slate-900 tabular-nums mt-1">{withHours} 개사</div>
        </div>
      </div>

      <div className="overflow-x-auto -mx-1">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-slate-400 border-b border-slate-100">
              <th className="font-medium py-2 px-2">회사명</th>
              <th className="font-medium py-2 px-2 text-right">'26예상시간</th>
              <th className="font-medium py-2 px-2 text-right">{person} 투입시간</th>
            </tr>
          </thead>
          <tbody>
            {personRows.map((r) => (
              <tr key={r.id} className="border-b border-slate-50 hover:bg-slate-50/70">
                <td className="py-2 px-2 font-medium text-slate-700">{r.name}</td>
                <td className="py-2 px-2 text-right tabular-nums text-slate-400">{num(r.est26)}</td>
                <td className="py-2 px-2 text-right tabular-nums text-slate-700 font-semibold">
                  {edit ? <EditableNumber value={r.h} edit={edit} onChange={(v) => updateNested("timesheet", r.id, "hours", person, v)} /> : num(r.h)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-slate-200 font-bold text-slate-700">
              <td className="py-2 px-2">합계</td>
              <td className="py-2 px-2 text-right tabular-nums">{num(personRows.reduce((s, r) => s + (r.est26 || 0), 0))}</td>
              <td className="py-2 px-2 text-right tabular-nums">{num(total)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
      <p className="text-xs text-slate-400 mt-4">타임시트 집계와 연동됩니다 · 편집 모드에서 {person}의 회사별 투입시간을 입력하세요.</p>
    </Card>
  );
}
