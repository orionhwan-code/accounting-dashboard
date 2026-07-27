"use client";

import { useMemo, useState } from "react";
import { Card, SectionTitle } from "./ui";
import { useData } from "@/lib/store";
import { scheduleOwners } from "@/lib/scheduleData";
import { EditableText, EditableSelect, DeleteButton, AddButton } from "./editable";
import ExcelButton from "./ExcelButton";
import { downloadExcel } from "@/lib/exportExcel";

const OWNER_STYLE = {
  고병현: { chip: "bg-blue-100 text-blue-800", dot: "bg-blue-500" },
  김대환: { chip: "bg-violet-100 text-violet-800", dot: "bg-violet-500" },
  연준호: { chip: "bg-emerald-100 text-emerald-800", dot: "bg-emerald-500" },
  공지사항: { chip: "bg-rose-100 text-rose-800", dot: "bg-rose-500" },
  "미확정 스케줄": { chip: "bg-amber-100 text-amber-800", dot: "bg-amber-500" },
};
const fallback = { chip: "bg-slate-100 text-slate-700", dot: "bg-slate-400" };
const styleOf = (o) => OWNER_STYLE[o] || fallback;
const WEEK = ["일", "월", "화", "수", "목", "금", "토"];
const ORDER = ["고병현", "김대환", "연준호", "공지사항", "미확정 스케줄"];

export default function ScheduleCalendar() {
  const { data, edit, updateItem, addItem, removeItem } = useData();
  const items = data.schedule || [];
  const [ym, setYm] = useState({ y: 2026, m: 7 });

  const allOwners = Array.from(new Set([...ORDER, ...scheduleOwners(items)]));
  const ownersInData = allOwners.filter((o) => items.some((i) => i.owner === o) || ORDER.includes(o));
  const [active, setActive] = useState(() => new Set(ownersInData));
  const toggle = (o) => setActive((p) => { const n = new Set(p); n.has(o) ? n.delete(o) : n.add(o); return n; });

  const { y, m } = ym;
  const pad = (n) => String(n).padStart(2, "0");
  const monthStr = `${y}-${pad(m)}`;
  const daysInMonth = new Date(y, m, 0).getDate();
  const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);

  const map = useMemo(() => {
    const mm = {};
    items.forEach((it) => { (mm[`${it.owner}|${it.date}`] = mm[`${it.owner}|${it.date}`] || []).push(it.task); });
    return mm;
  }, [items]);

  const monthItems = items.filter((it) => it.date.startsWith(monthStr));
  const monthCount = monthItems.filter((it) => active.has(it.owner)).length;

  const move = (d) => setYm((c) => { let mm = c.m + d, yy = c.y; if (mm < 1) { mm = 12; yy -= 1; } if (mm > 12) { mm = 1; yy += 1; } return { y: yy, m: mm }; });

  const shownOwners = ownersInData.filter((o) => active.has(o));
  const dow = (d) => new Date(y, m - 1, d).getDay();
  const up = (id, key) => (v) => updateItem("schedule", id, key, v);

  const exportXlsx = () => {
    const out = [...items]
      .sort((a, b) => (a.date < b.date ? -1 : 1))
      .map((it) => ({ 날짜: it.date, 담당자: it.owner, 내용: it.task }));
    downloadExcel("감사스케줄.xlsx", out, "스케줄");
  };

  return (
    <Card className="p-5">
      <SectionTitle icon="📆" title="감사 스케줄 캘린더" desc="담당자(행) × 날짜(열) 가로형 일정표"
        right={
          <div className="flex items-center gap-2">
            <ExcelButton onClick={exportXlsx} />
            <div className="flex items-center gap-1">
              <button onClick={() => move(-1)} className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600">‹</button>
              <span className="text-sm font-bold text-slate-700 w-24 text-center tabular-nums">{y}년 {m}월</span>
              <button onClick={() => move(1)} className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600">›</button>
            </div>
          </div>
        } />

      <div className="flex flex-wrap gap-1.5 mb-4">
        {ownersInData.map((o) => {
          const on = active.has(o); const st = styleOf(o);
          return (
            <button key={o} onClick={() => toggle(o)} className={`px-2.5 py-1 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 border transition ${on ? "bg-white border-slate-200 text-slate-700" : "bg-slate-50 border-transparent text-slate-300"}`}>
              <span className={`w-2 h-2 rounded-full ${on ? st.dot : "bg-slate-300"}`} />{o}
            </button>
          );
        })}
        <span className="text-xs text-slate-400 self-center ml-1">이 달 {monthCount}건</span>
      </div>

      <div className="overflow-x-auto border border-slate-100 rounded-xl">
        <table className="border-collapse" style={{ minWidth: 120 + days.length * 92 }}>
          <thead>
            <tr>
              <th className="sticky left-0 z-20 bg-slate-50 border-b border-r border-slate-200 px-3 py-2 text-left text-xs font-semibold text-slate-500 w-[120px] min-w-[120px]">담당자</th>
              {days.map((d) => {
                const w = dow(d);
                return (
                  <th key={d} className={`border-b border-slate-100 px-1 py-1.5 text-center min-w-[92px] ${w === 0 ? "bg-rose-50" : w === 6 ? "bg-blue-50" : "bg-slate-50/60"}`}>
                    <div className={`text-sm font-bold ${w === 0 ? "text-rose-500" : w === 6 ? "text-blue-500" : "text-slate-600"}`}>{d}</div>
                    <div className="text-[10px] text-slate-400">{WEEK[w]}</div>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {shownOwners.map((o) => {
              const st = styleOf(o);
              return (
                <tr key={o} className="align-top">
                  <td className="sticky left-0 z-10 bg-white border-r border-b border-slate-200 px-3 py-2 w-[120px] min-w-[120px]">
                    <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-700"><span className={`w-2 h-2 rounded-full ${st.dot}`} />{o}</span>
                  </td>
                  {days.map((d) => {
                    const w = dow(d);
                    const tasks = map[`${o}|${monthStr}-${pad(d)}`] || [];
                    return (
                      <td key={d} className={`border-b border-l border-slate-50 p-1 min-w-[92px] ${w === 0 || w === 6 ? "bg-slate-50/40" : ""}`}>
                        <div className="space-y-1">
                          {tasks.map((t, i) => <div key={i} className={`text-[10px] leading-tight px-1.5 py-1 rounded ${st.chip}`} title={t}>{t}</div>)}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* 편집 모드: 이 달 일정 편집 */}
      {edit && (
        <div className="mt-5 border-t border-slate-100 pt-4">
          <p className="text-sm font-bold text-slate-700 mb-2">✏️ {y}년 {m}월 일정 편집</p>
          <div className="space-y-2">
            {monthItems.map((it) => (
              <div key={it.id} className="flex items-center gap-2 flex-wrap">
                <EditableSelect value={it.owner} edit={true} options={ownersInData} onChange={up(it.id, "owner")} />
                <EditableText value={it.date} edit={true} onChange={up(it.id, "date")} inputClassName="!w-32 !text-sm" />
                <input className="ed-input !text-sm flex-1 min-w-[160px]" value={it.task} onChange={(e) => up(it.id, "task")(e.target.value)} />
                <DeleteButton onClick={() => removeItem("schedule", it.id)} />
              </div>
            ))}
            {monthItems.length === 0 && <p className="text-xs text-slate-400">이 달 일정이 없습니다. 아래 버튼으로 추가하세요.</p>}
          </div>
          <AddButton onClick={() => addItem("schedule", { owner: ORDER[0], date: `${monthStr}-01`, task: "새 일정" })}>+ {m}월 일정 추가</AddButton>
        </div>
      )}

      <p className="text-xs text-slate-400 mt-3">총 {items.length}건 · 좌우로 스크롤하여 날짜 확인 · 담당자 칩으로 행 표시/숨김{edit ? " · 아래에서 이 달 일정 편집" : ""}</p>
    </Card>
  );
}
