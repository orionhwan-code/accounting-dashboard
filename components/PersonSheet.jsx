"use client";

import { useState } from "react";
import { Card, SectionTitle } from "./ui";
import { useData } from "@/lib/store";
import { TIMESHEET_PERSONS } from "@/lib/timesheetData";
import { EditableNumber } from "./editable";
import ExcelButton from "./ExcelButton";
import { downloadExcel } from "@/lib/exportExcel";

const num = (n) => (n || 0).toLocaleString("ko-KR");

// fixedPerson 이 주어지면 그 사람 전용 메뉴. 날짜별 타임시트(일자·회사·업무·시간) 입력.
export default function PersonSheet({ fixedPerson = null }) {
  const { data, edit, updateItem, addItem, removeItem } = useData();
  const [picked, setPicked] = useState(TIMESHEET_PERSONS[0]);
  const person = fixedPerson || picked;

  const companies = (data.timesheet || []).map((r) => r.name);
  const entries = (data.timelog || []).filter((e) => e.person === person);
  const total = entries.reduce((s, e) => s + (Number(e.hours) || 0), 0);

  const up = (id, key) => (v) => updateItem("timelog", id, key, v);

  const addRow = () =>
    addItem("timelog", { person, date: "2026-", client: companies[0] || "", work: "", hours: 0 });

  const exportXlsx = () => {
    const out = entries.map((e) => ({ 일자: e.date, 성명: person, 회사명: e.client, 업무구분: e.work, "투입시간(h)": e.hours }));
    downloadExcel(`인별타임시트_${person}.xlsx`, out, person);
  };

  return (
    <Card className="p-5">
      <SectionTitle
        icon="🧑‍💼"
        title={fixedPerson ? `${person} 타임시트` : "인별 타임시트"}
        desc="날짜별 투입시간 입력 (일자·회사·업무·시간) → 타임시트 집계에 자동 합산"
        right={
          <div className="flex items-center gap-2">
            <ExcelButton onClick={exportXlsx} />
            {!fixedPerson && (
              <select className="ed-input !w-28 ed-select" value={picked} onChange={(e) => setPicked(e.target.value)}>
                {TIMESHEET_PERSONS.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            )}
          </div>
        }
      />

      <div className="flex gap-3 mb-4">
        <div className="rounded-xl bg-slate-50 px-4 py-3 flex-1">
          <div className="text-xs text-slate-500">{person} 총 투입시간</div>
          <div className="text-2xl font-extrabold text-slate-900 tabular-nums mt-1">{num(total)} h</div>
        </div>
        <div className="rounded-xl bg-slate-50 px-4 py-3 flex-1">
          <div className="text-xs text-slate-500">입력 건수</div>
          <div className="text-2xl font-extrabold text-slate-900 tabular-nums mt-1">{entries.length} 건</div>
        </div>
      </div>

      {!edit && (
        <p className="text-xs text-amber-700 bg-amber-50 rounded-lg px-3 py-2 mb-3">
          입력하려면 우측 하단 <b>"편집하기"</b>를 켠 뒤 <b>+ 행 추가</b>로 날짜별 업무를 기록하세요.
        </p>
      )}

      <div className="overflow-x-auto -mx-1">
        <table className="w-full text-sm" style={{ minWidth: 560 }}>
          <thead>
            <tr className="text-left text-xs text-slate-400 border-b border-slate-100">
              <th className="font-medium py-2 px-2 whitespace-nowrap">일자</th>
              <th className="font-medium py-2 px-2">회사명</th>
              <th className="font-medium py-2 px-2">업무구분</th>
              <th className="font-medium py-2 px-2 text-right whitespace-nowrap">투입시간(h)</th>
              {edit && <th className="py-2 px-2"></th>}
            </tr>
          </thead>
          <tbody>
            {entries.map((e) => (
              <tr key={e.id} className="border-b border-slate-50 hover:bg-slate-50/70">
                <td className="py-2 px-2 whitespace-nowrap tabular-nums">
                  {edit ? <input className="ed-input !w-28 !text-sm" value={e.date} placeholder="2026-07-01" onChange={(ev) => up(e.id, "date")(ev.target.value)} /> : (e.date || "–")}
                </td>
                <td className="py-2 px-2">
                  {edit ? (
                    <select className="ed-input ed-select !text-sm" value={e.client} onChange={(ev) => up(e.id, "client")(ev.target.value)}>
                      <option value="">(선택)</option>
                      {companies.map((c) => <option key={c} value={c}>{c}</option>)}
                      {e.client && !companies.includes(e.client) && <option value={e.client}>{e.client}</option>}
                    </select>
                  ) : (e.client || "–")}
                </td>
                <td className="py-2 px-2">
                  {edit ? <input className="ed-input !text-sm" value={e.work} placeholder="예: 기말감사, 재고실사" onChange={(ev) => up(e.id, "work")(ev.target.value)} /> : (e.work || "–")}
                </td>
                <td className="py-2 px-2 text-right tabular-nums font-semibold text-slate-700">
                  {edit ? <EditableNumber value={e.hours} edit={edit} onChange={up(e.id, "hours")} /> : num(e.hours)}
                </td>
                {edit && <td className="py-2 px-2"><button onClick={() => removeItem("timelog", e.id)} className="ed-del">×</button></td>}
              </tr>
            ))}
            {entries.length === 0 && (
              <tr><td colSpan={edit ? 5 : 4} className="py-6 text-center text-slate-400 text-sm">입력된 항목이 없습니다.</td></tr>
            )}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-slate-200 font-bold text-slate-700">
              <td className="py-2 px-2" colSpan={3}>합계</td>
              <td className="py-2 px-2 text-right tabular-nums">{num(total)}</td>
              {edit && <td></td>}
            </tr>
          </tfoot>
        </table>
      </div>

      {edit && (
        <button onClick={addRow} className="ed-add">+ 행 추가 ({person})</button>
      )}
      <p className="text-xs text-slate-400 mt-3">여기 입력한 시간은 회사명 기준으로 "타임시트 집계"의 {person} 열에 자동 합산됩니다.</p>
    </Card>
  );
}
