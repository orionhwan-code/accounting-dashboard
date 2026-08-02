"use client";

import { Card, SectionTitle } from "./ui";
import { useData } from "@/lib/store";
import ExcelButton from "./ExcelButton";
import { downloadExcel } from "@/lib/exportExcel";

const ACTION_STYLE = {
  추가: "bg-emerald-50 text-emerald-700",
  수정: "bg-blue-50 text-blue-700",
  삭제: "bg-rose-50 text-rose-700",
  메뉴이동: "bg-slate-100 text-slate-600",
};

function fmt(ts) {
  try {
    const d = new Date(ts);
    const p = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
  } catch (e) {
    return ts;
  }
}

export default function Changelog() {
  const { data, edit, clearLog } = useData();
  const log = data.changelog || [];

  const exportXlsx = () =>
    downloadExcel("변경이력.xlsx", log.map((l) => ({ 시간: fmt(l.ts), 편집자: l.user, 작업: l.action, 내용: l.detail })), "변경이력");

  return (
    <Card className="p-5">
      <SectionTitle
        icon="🕓"
        title="변경 이력"
        desc="누가 · 언제 · 무엇을 바꿨는지 기록 (최근 300건)"
        right={
          <div className="flex items-center gap-2">
            <ExcelButton onClick={exportXlsx} />
            {edit && log.length > 0 && (
              <button onClick={() => { if (window.confirm("변경 이력을 모두 지울까요?")) clearLog(); }} className="text-xs text-rose-600 border border-rose-200 px-2.5 py-1.5 rounded-lg hover:bg-rose-50 font-semibold">
                이력 비우기
              </button>
            )}
          </div>
        }
      />
      <div className="overflow-x-auto -mx-1">
        <table className="w-full text-sm" style={{ minWidth: 520 }}>
          <thead>
            <tr className="text-left text-xs text-slate-400 border-b border-slate-100">
              <th className="font-medium py-2 px-2 whitespace-nowrap">시간</th>
              <th className="font-medium py-2 px-2 whitespace-nowrap">편집자</th>
              <th className="font-medium py-2 px-2 whitespace-nowrap">작업</th>
              <th className="font-medium py-2 px-2">내용</th>
            </tr>
          </thead>
          <tbody>
            {log.map((l) => (
              <tr key={l.id} className="border-b border-slate-50">
                <td className="py-2 px-2 text-slate-500 whitespace-nowrap tabular-nums">{fmt(l.ts)}</td>
                <td className="py-2 px-2 text-slate-700 font-medium whitespace-nowrap">{l.user}</td>
                <td className="py-2 px-2 whitespace-nowrap"><span className={`text-[11px] font-semibold px-2 py-0.5 rounded ${ACTION_STYLE[l.action] || "bg-slate-100 text-slate-600"}`}>{l.action}</span></td>
                <td className="py-2 px-2 text-slate-600">{l.detail}</td>
              </tr>
            ))}
            {log.length === 0 && <tr><td colSpan={4} className="py-8 text-center text-slate-400">아직 변경 이력이 없습니다. 편집하면 자동으로 기록됩니다.</td></tr>}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
