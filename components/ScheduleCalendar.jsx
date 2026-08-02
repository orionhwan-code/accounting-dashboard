"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Card, SectionTitle } from "./ui";
import { useData } from "@/lib/store";
import { scheduleOwners } from "@/lib/scheduleData";
import ExcelButton from "./ExcelButton";
import { downloadExcel } from "@/lib/exportExcel";

const OWNER_STYLE = {
  고병현: { chip: "bg-blue-100 text-blue-800", dot: "bg-blue-500", pill: "bg-blue-100 text-blue-800", accent: "#3b82f6", rowTint: "bg-blue-50/30" },
  김대환: { chip: "bg-violet-100 text-violet-800", dot: "bg-violet-500", pill: "bg-violet-100 text-violet-800", accent: "#8b5cf6", rowTint: "bg-violet-50/30" },
  연준호: { chip: "bg-emerald-100 text-emerald-800", dot: "bg-emerald-500", pill: "bg-emerald-100 text-emerald-800", accent: "#10b981", rowTint: "bg-emerald-50/30" },
  공지사항: { chip: "bg-rose-100 text-rose-800", dot: "bg-rose-500", pill: "bg-rose-100 text-rose-800", accent: "#f43f5e", rowTint: "bg-rose-50/30" },
  "미확정 스케줄": { chip: "bg-amber-100 text-amber-800", dot: "bg-amber-500", pill: "bg-amber-100 text-amber-800", accent: "#f59e0b", rowTint: "bg-amber-50/30" },
};
const fallback = { chip: "bg-slate-100 text-slate-700", dot: "bg-slate-400", pill: "bg-slate-100 text-slate-700", accent: "#94a3b8", rowTint: "" };
const styleOf = (o) => OWNER_STYLE[o] || fallback;
const WEEK = ["일", "월", "화", "수", "목", "금", "토"];
const ORDER = ["고병현", "김대환", "연준호", "공지사항", "미확정 스케줄"];

export default function ScheduleCalendar() {
  const { data, edit, updateItem, addItem, removeItem } = useData();
  const items = data.schedule || [];
  const [ym, setYm] = useState({ y: 2026, m: 7 });
  const [todayStr, setTodayStr] = useState(null);
  const scrollRef = useRef(null);

  // 처음 열 때 오늘이 속한 달로 이동 + 오늘 날짜 강조
  useEffect(() => {
    const d = new Date();
    setYm({ y: d.getFullYear(), m: d.getMonth() + 1 });
    const p2 = (n) => String(n).padStart(2, "0");
    setTodayStr(`${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`);
  }, []);

  const ownersInData = Array.from(new Set([...ORDER, ...scheduleOwners(items)]));
  const [active, setActive] = useState(() => new Set(ownersInData));
  const toggle = (o) => setActive((p) => { const n = new Set(p); n.has(o) ? n.delete(o) : n.add(o); return n; });

  const { y, m } = ym;
  const pad = (n) => String(n).padStart(2, "0");
  const monthStr = `${y}-${pad(m)}`;
  const daysInMonth = new Date(y, m, 0).getDate();
  const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);

  // 오늘이 이번 달이면 오늘 칸이 보이도록 가로 스크롤
  useEffect(() => {
    if (!todayStr || !todayStr.startsWith(monthStr)) return;
    const day = parseInt(todayStr.slice(8), 10);
    const colW = edit ? 108 : 92;
    const el = scrollRef.current;
    if (el) el.scrollLeft = Math.max(0, 120 + (day - 1) * colW - el.clientWidth / 2 + colW / 2);
  }, [todayStr, monthStr, edit, daysInMonth]);

  // (owner|date) -> [{id, task}]
  const map = useMemo(() => {
    const mm = {};
    items.forEach((it) => { (mm[`${it.owner}|${it.date}`] = mm[`${it.owner}|${it.date}`] || []).push(it); });
    return mm;
  }, [items]);

  const monthCount = items.filter((it) => it.date.startsWith(monthStr) && active.has(it.owner)).length;
  const move = (d) => setYm((c) => { let mm = c.m + d, yy = c.y; if (mm < 1) { mm = 12; yy -= 1; } if (mm > 12) { mm = 1; yy += 1; } return { y: yy, m: mm }; });
  const shownOwners = ownersInData.filter((o) => active.has(o));
  const dow = (d) => new Date(y, m - 1, d).getDay();

  const exportXlsx = () => {
    const out = [...items].sort((a, b) => (a.date < b.date ? -1 : 1)).map((it) => ({ 날짜: it.date, 담당자: it.owner, 내용: it.task }));
    downloadExcel("감사스케줄.xlsx", out, "스케줄");
  };

  return (
    <Card className="p-5">
      <SectionTitle icon="📆" title="감사 스케줄 캘린더" desc={edit ? "칸을 클릭해 바로 입력·수정하고, + 로 일정을 추가하세요" : "담당자(행) × 날짜(열) 가로형 일정표"}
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

      <div ref={scrollRef} className="overflow-x-auto border border-slate-100 rounded-xl">
        <table className="border-collapse" style={{ minWidth: 120 + days.length * (edit ? 108 : 92) }}>
          <thead>
            <tr>
              <th className="sticky left-0 z-20 bg-slate-50 border-b border-r border-slate-200 px-3 py-2 text-left text-xs font-semibold text-slate-500 w-[120px] min-w-[120px]">담당자</th>
              {days.map((d) => {
                const w = dow(d);
                const isToday = todayStr === `${monthStr}-${pad(d)}`;
                return (
                  <th key={d} className={`border-b border-slate-100 px-1 py-1.5 text-center ${isToday ? "bg-brand-100 ring-1 ring-brand-400" : w === 0 ? "bg-rose-50" : w === 6 ? "bg-blue-50" : "bg-slate-50/60"}`} style={{ minWidth: edit ? 108 : 92 }}>
                    <div className={`text-sm font-bold ${isToday ? "text-brand-700" : w === 0 ? "text-rose-500" : w === 6 ? "text-blue-500" : "text-slate-600"}`}>{d}</div>
                    <div className={`text-[10px] ${isToday ? "text-brand-600 font-semibold" : "text-slate-400"}`}>{isToday ? "오늘" : WEEK[w]}</div>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {shownOwners.map((o) => {
              const st = styleOf(o);
              return (
                <tr key={o} className={`align-top ${st.rowTint}`}>
                  <td className="sticky left-0 z-10 bg-white border-r border-b border-slate-200 px-2 py-2 w-[120px] min-w-[120px]" style={{ borderLeft: `4px solid ${st.accent}` }}>
                    <span className={`inline-flex items-center text-sm font-bold px-2 py-1 rounded-lg ${st.pill}`}>{o}</span>
                  </td>
                  {days.map((d) => {
                    const w = dow(d);
                    const isToday = todayStr === `${monthStr}-${pad(d)}`;
                    const key = `${o}|${monthStr}-${pad(d)}`;
                    const cell = map[key] || [];
                    return (
                      <td key={d} className={`border-b border-l border-slate-50 p-1 align-top ${isToday ? "bg-brand-50/60" : w === 0 || w === 6 ? "bg-slate-50/40" : ""}`} style={{ minWidth: edit ? 108 : 92 }}>
                        <div className="space-y-1">
                          {cell.map((it) =>
                            edit ? (
                              <div key={it.id} className="flex items-start gap-0.5">
                                <textarea
                                  rows={2}
                                  className={`ed-input !text-[10px] !leading-tight !px-1 !py-0.5 ${st.chip}`}
                                  value={it.task}
                                  onChange={(e) => updateItem("schedule", it.id, "task", e.target.value)}
                                />
                                <button onClick={() => removeItem("schedule", it.id)} className="text-rose-400 hover:text-rose-600 text-xs leading-none mt-0.5" title="삭제">×</button>
                              </div>
                            ) : (
                              <div key={it.id} className={`text-[10px] leading-tight px-1.5 py-1 rounded ${st.chip}`} title={it.task}>{it.task}</div>
                            )
                          )}
                          {edit && (
                            <button
                              onClick={() => addItem("schedule", { owner: o, date: `${monthStr}-${pad(d)}`, task: "" })}
                              className="w-full text-[11px] text-slate-400 hover:text-brand-500 hover:bg-brand-50 rounded py-0.5"
                              title={`${o} · ${m}/${d} 일정 추가`}
                            >+ 추가</button>
                          )}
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

      <p className="text-xs text-slate-400 mt-3">총 {items.length}건 · 좌우로 스크롤하여 날짜 확인 · 담당자 칩으로 행 표시/숨김{edit ? " · 칸을 직접 수정하거나 + 로 추가" : ""}</p>
    </Card>
  );
}
