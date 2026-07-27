"use client";

import { Card, SectionTitle } from "./ui";
import { useData } from "@/lib/store";
import { TIMESHEET_PERSONS, tsTotal, tsShort, personTotals } from "@/lib/timesheetData";
import { EditableText, EditableNumber, DeleteButton, AddButton } from "./editable";
import ExcelButton from "./ExcelButton";
import { downloadExcel } from "@/lib/exportExcel";

const num = (n) => (n || 0).toLocaleString("ko-KR");

export default function Timesheet() {
  const { data, edit, updateItem, updateNested, addItem, removeItem } = useData();
  const rows = data.timesheet || [];

  const totals = personTotals(rows);
  const totalEst = rows.reduce((s, r) => s + (r.est26 || 0), 0);
  const totalLogged = rows.reduce((s, r) => s + tsTotal(r), 0);

  const exportXlsx = () => {
    const out = rows.map((r) => {
      const o = { 회사명: r.name, "'25실적": r.prev25, "'26예상": r.est26 };
      TIMESHEET_PERSONS.forEach((p) => (o[p] = r.hours?.[p] || 0));
      o["합계"] = tsTotal(r);
      o["부족"] = tsShort(r);
      return o;
    });
    downloadExcel("타임시트집계.xlsx", out, "타임시트집계");
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Card className="p-5"><div className="text-sm text-slate-500">총 '26 예상시간</div><div className="mt-3 text-2xl font-extrabold tabular-nums">{num(totalEst)} h</div></Card>
        <Card className="p-5"><div className="text-sm text-slate-500">입력 합계</div><div className="mt-3 text-2xl font-extrabold tabular-nums">{num(totalLogged)} h</div></Card>
        <Card className="p-5"><div className="text-sm text-slate-500">잔여(부족)</div><div className={`mt-3 text-2xl font-extrabold tabular-nums ${totalLogged - totalEst < 0 ? "text-rose-600" : "text-emerald-600"}`}>{num(totalLogged - totalEst)} h</div></Card>
        <Card className="p-5"><div className="text-sm text-slate-500">대상 회사</div><div className="mt-3 text-2xl font-extrabold tabular-nums">{rows.length} 개사</div></Card>
      </div>

      <Card className="p-5">
        <SectionTitle icon="⏱️" title="타임시트 집계" desc="회사 × 담당자 투입시간 · 편집 모드에서 시간 입력 시 합계·부족 자동 계산" right={<ExcelButton onClick={exportXlsx} />} />
        <div className="overflow-x-auto -mx-1">
          <table className="w-full text-sm" style={{ minWidth: 720 }}>
            <thead>
              <tr className="text-left text-xs text-slate-400 border-b border-slate-100">
                <th className="font-medium py-2 px-2">회사명</th>
                <th className="font-medium py-2 px-2 text-right">'25실적</th>
                <th className="font-medium py-2 px-2 text-right">'26예상</th>
                {TIMESHEET_PERSONS.map((p) => <th key={p} className="font-medium py-2 px-2 text-right whitespace-nowrap">{p}</th>)}
                <th className="font-medium py-2 px-2 text-right">합계</th>
                <th className="font-medium py-2 px-2 text-right">부족</th>
                {edit && <th className="py-2 px-2"></th>}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const tot = tsTotal(r), sh = tsShort(r);
                return (
                  <tr key={r.id} className="border-b border-slate-50 hover:bg-slate-50/70">
                    <td className="py-2 px-2 font-semibold text-slate-800 whitespace-nowrap min-w-[140px]">
                      <EditableText value={r.name} edit={edit} onChange={(v) => updateItem("timesheet", r.id, "name", v)} />
                    </td>
                    <td className="py-2 px-2 text-right tabular-nums text-slate-400">
                      {edit ? <EditableNumber value={r.prev25} edit={edit} onChange={(v) => updateItem("timesheet", r.id, "prev25", v)} /> : num(r.prev25)}
                    </td>
                    <td className="py-2 px-2 text-right tabular-nums text-slate-500">
                      {edit ? <EditableNumber value={r.est26} edit={edit} onChange={(v) => updateItem("timesheet", r.id, "est26", v)} /> : num(r.est26)}
                    </td>
                    {TIMESHEET_PERSONS.map((p) => (
                      <td key={p} className="py-2 px-2 text-right tabular-nums text-slate-600">
                        {edit ? <EditableNumber value={r.hours?.[p] || 0} edit={edit} onChange={(v) => updateNested("timesheet", r.id, "hours", p, v)} /> : (r.hours?.[p] || 0)}
                      </td>
                    ))}
                    <td className="py-2 px-2 text-right tabular-nums font-bold text-slate-800">{num(tot)}</td>
                    <td className={`py-2 px-2 text-right tabular-nums font-semibold ${sh < 0 ? "text-rose-600" : "text-emerald-600"}`}>{num(sh)}</td>
                    {edit && <td className="py-2 px-2"><DeleteButton onClick={() => removeItem("timesheet", r.id)} /></td>}
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-slate-200 font-bold text-slate-700">
                <td className="py-2 px-2">합계</td>
                <td className="py-2 px-2 text-right tabular-nums">{num(rows.reduce((s, r) => s + (r.prev25 || 0), 0))}</td>
                <td className="py-2 px-2 text-right tabular-nums">{num(totalEst)}</td>
                {TIMESHEET_PERSONS.map((p) => <td key={p} className="py-2 px-2 text-right tabular-nums">{num(totals[p])}</td>)}
                <td className="py-2 px-2 text-right tabular-nums">{num(totalLogged)}</td>
                <td className="py-2 px-2 text-right tabular-nums">{num(totalLogged - totalEst)}</td>
                {edit && <td></td>}
              </tr>
            </tfoot>
          </table>
        </div>
        {edit && (
          <AddButton onClick={() => addItem("timesheet", { name: "새 회사", prev25: 0, est26: 0, eqcr: "", hours: Object.fromEntries(TIMESHEET_PERSONS.map((p) => [p, 0])) })}>+ 회사 추가</AddButton>
        )}
        <p className="text-xs text-slate-400 mt-4">출처: "투입시간집계" 시트 · 담당자별 실제 투입시간은 편집 모드에서 입력하세요.</p>
      </Card>
    </div>
  );
}
