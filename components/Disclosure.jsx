"use client";

import { Card, SectionTitle } from "./ui";
import { useData } from "@/lib/store";
import { EditableText, EditableNumber, DeleteButton, AddButton } from "./editable";
import ExcelButton from "./ExcelButton";
import { downloadExcel } from "@/lib/exportExcel";

const num = (n) => (n === "" || n === null || n === undefined ? "–" : Number(n).toLocaleString("ko-KR"));

export default function Disclosure() {
  const { data, edit, updateItem, addItem, removeItem } = useData();
  const rows = data.disclosure || [];
  const up = (id, key) => (v) => updateItem("disclosure", id, key, v);

  const disclosed = rows.filter((r) => r.discloseDate).length;

  const exportXlsx = () => {
    const out = rows.map((r) => ({
      회사명: r.name, 인차지: r.incharge, 담당이사: r.ep, 감사의견: r.opinion,
      공시일자: r.discloseDate, 보고서일: r.reportDate, 자산총계: r.asset, 부채총계: r.liab,
      자본총계: r.equity, 매출액: r.sales, 당기순손익: r.netIncome, 주총일: r.agmDate, "총외감시간": r.auditHours,
    }));
    downloadExcel("감사공시결과.xlsx", out, "감사공시결과");
  };

  return (
    <Card className="p-5">
      <SectionTitle icon="📢" title="26 감사공시결과" desc={`감사보고서 공시 결과 · 공시완료 ${disclosed}/${rows.length}건`} right={<ExcelButton onClick={exportXlsx} />} />
      <div className="overflow-x-auto -mx-1">
        <table className="w-full text-sm" style={{ minWidth: 1000 }}>
          <thead>
            <tr className="text-left text-xs text-slate-400 border-b border-slate-100">
              <th className="font-medium py-2 px-2">회사명</th>
              <th className="font-medium py-2 px-2 whitespace-nowrap">인차지</th>
              <th className="font-medium py-2 px-2 whitespace-nowrap">담당이사</th>
              <th className="font-medium py-2 px-2 whitespace-nowrap">감사의견</th>
              <th className="font-medium py-2 px-2 whitespace-nowrap">공시일자</th>
              <th className="font-medium py-2 px-2 whitespace-nowrap">보고서일</th>
              <th className="font-medium py-2 px-2 text-right whitespace-nowrap">자산총계</th>
              <th className="font-medium py-2 px-2 text-right whitespace-nowrap">매출액</th>
              <th className="font-medium py-2 px-2 text-right whitespace-nowrap">당기순손익</th>
              <th className="font-medium py-2 px-2 whitespace-nowrap">주총일</th>
              <th className="font-medium py-2 px-2 text-right whitespace-nowrap">총외감시간</th>
              {edit && <th className="py-2 px-2"></th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-b border-slate-50 hover:bg-slate-50/70">
                <td className="py-2 px-2 font-semibold text-slate-800 whitespace-nowrap"><EditableText value={r.name} edit={edit} onChange={up(r.id, "name")} /></td>
                <td className="py-2 px-2 text-slate-600 whitespace-nowrap"><EditableText value={r.incharge} edit={edit} onChange={up(r.id, "incharge")} inputClassName="!w-16" /></td>
                <td className="py-2 px-2 text-slate-600 whitespace-nowrap"><EditableText value={r.ep} edit={edit} onChange={up(r.id, "ep")} inputClassName="!w-16" /></td>
                <td className="py-2 px-2 whitespace-nowrap">
                  {edit ? <EditableText value={r.opinion} edit={edit} onChange={up(r.id, "opinion")} placeholder="적정" inputClassName="!w-20" />
                    : r.opinion ? <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">{r.opinion}</span> : <span className="text-slate-300">–</span>}
                </td>
                <td className="py-2 px-2 text-slate-500 whitespace-nowrap tabular-nums">{edit ? <EditableText value={r.discloseDate} edit={edit} onChange={up(r.id, "discloseDate")} inputClassName="!w-28 !text-xs" /> : (r.discloseDate || "–")}</td>
                <td className="py-2 px-2 text-slate-500 whitespace-nowrap tabular-nums">{edit ? <EditableText value={r.reportDate} edit={edit} onChange={up(r.id, "reportDate")} inputClassName="!w-28 !text-xs" /> : (r.reportDate || "–")}</td>
                <td className="py-2 px-2 text-right tabular-nums text-slate-600">{edit ? <EditableNumber value={r.asset || 0} edit={edit} onChange={up(r.id, "asset")} /> : num(r.asset)}</td>
                <td className="py-2 px-2 text-right tabular-nums text-slate-600">{edit ? <EditableNumber value={r.sales || 0} edit={edit} onChange={up(r.id, "sales")} /> : num(r.sales)}</td>
                <td className="py-2 px-2 text-right tabular-nums text-slate-600">{edit ? <EditableNumber value={r.netIncome || 0} edit={edit} onChange={up(r.id, "netIncome")} /> : num(r.netIncome)}</td>
                <td className="py-2 px-2 text-slate-500 whitespace-nowrap tabular-nums">{edit ? <EditableText value={r.agmDate} edit={edit} onChange={up(r.id, "agmDate")} inputClassName="!w-28 !text-xs" /> : (r.agmDate || "–")}</td>
                <td className="py-2 px-2 text-right tabular-nums text-slate-600">{edit ? <EditableNumber value={r.auditHours || 0} edit={edit} onChange={up(r.id, "auditHours")} /> : num(r.auditHours)}</td>
                {edit && <td className="py-2 px-2"><DeleteButton onClick={() => removeItem("disclosure", r.id)} /></td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {edit && (
        <AddButton onClick={() => addItem("disclosure", { name: "새 회사", incharge: "", ep: "박권종", opinion: "", discloseDate: "", reportDate: "", asset: 0, liab: 0, equity: 0, sales: 0, netIncome: 0, agmDate: "", auditHours: 0 })}>+ 공시결과 추가</AddButton>
      )}
      <p className="text-xs text-slate-400 mt-4">출처: "26감사공시결과" 시트 · 감사 완료 후 재무수치·의견·공시일을 편집 모드에서 입력하세요.</p>
    </Card>
  );
}
