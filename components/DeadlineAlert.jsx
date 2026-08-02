"use client";

import { useEffect, useState } from "react";
import { Card, SectionTitle } from "./ui";
import { useData } from "@/lib/store";
import { EditableText, EditableSelect, DeleteButton, AddButton } from "./editable";

const TAG_OPTS = ["원천세", "법인세", "부가세", "지급명세서", "4대보험", "종합소득세", "신고"];

const TAG_COLOR = {
  주총: "bg-indigo-50 text-indigo-700",
  공시: "bg-emerald-50 text-emerald-700",
  원천세: "bg-blue-50 text-blue-700",
  법인세: "bg-violet-50 text-violet-700",
  지급명세서: "bg-teal-50 text-teal-700",
  "4대보험": "bg-fuchsia-50 text-fuchsia-700",
  부가세: "bg-amber-50 text-amber-700",
  신고: "bg-slate-100 text-slate-600",
};

// data.deadlines(세무 신고 마감) + disclosure(주총·공시일)을 모아 오늘 기준 D-day로 표시
export function collectDeadlines(data, todayStr) {
  const base = new Date(todayStr + "T00:00:00");
  const dday = (ds) => Math.round((new Date(ds + "T00:00:00") - base) / 86400000);
  const items = [];
  (data.deadlines || []).forEach((x) => { if (x.date) items.push({ date: x.date, title: x.title, tag: x.tag || "신고", targets: x.targets || "" }); });
  (data.disclosure || []).forEach((x) => {
    if (x.agmDate) items.push({ date: x.agmDate, title: `${x.name} 주주총회`, tag: "주총", targets: x.name });
    if (x.discloseDate) items.push({ date: x.discloseDate, title: `${x.name} 감사보고서 공시`, tag: "공시", targets: x.name });
  });
  return items.map((x) => ({ ...x, d: dday(x.date) })).filter((x) => !Number.isNaN(x.d));
}

export default function DeadlineAlert() {
  const { data, edit, updateItem, addItem, removeItem } = useData();
  const [today, setToday] = useState(null);
  useEffect(() => {
    const d = new Date();
    const p = (n) => String(n).padStart(2, "0");
    setToday(`${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`);
  }, []);
  if (!today) return null;

  const up = (id, key) => (v) => updateItem("deadlines", id, key, v);
  const deadlines = data.deadlines || [];
  const upcoming = collectDeadlines(data, today).filter((x) => x.d >= 0 && x.d <= 60).sort((a, b) => a.d - b.d).slice(0, 10);

  return (
    <Card className="p-5">
      <SectionTitle icon="⏰" title="마감 임박 (D-day)" desc="다가오는 신고·주총·공시 기한 · 오늘 기준 자동 계산" />
      {upcoming.length === 0 ? (
        <p className="text-sm text-slate-400">향후 60일 내 등록된 마감이 없습니다.</p>
      ) : (
        <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
          {upcoming.map((x, i) => {
            const urgent = x.d <= 3;
            const soon = x.d <= 7;
            return (
              <div key={i} className={`shrink-0 w-44 rounded-xl border p-3 ${urgent ? "border-rose-200 bg-rose-50" : soon ? "border-amber-200 bg-amber-50" : "border-slate-100 bg-white"}`}>
                <div className="flex items-center justify-between mb-1.5">
                  <span className={`text-[11px] font-semibold px-1.5 py-0.5 rounded ${TAG_COLOR[x.tag] || TAG_COLOR["신고"]}`}>{x.tag}</span>
                  <span className={`text-sm font-extrabold tabular-nums ${urgent ? "text-rose-600" : soon ? "text-amber-600" : "text-slate-700"}`}>
                    {x.d === 0 ? "D-DAY" : `D-${x.d}`}
                  </span>
                </div>
                <div className="text-sm font-semibold text-slate-800 leading-tight line-clamp-2">{x.title}</div>
                <div className="text-[11px] text-slate-400 mt-1 tabular-nums">{x.date}</div>
              </div>
            );
          })}
        </div>
      )}

      {edit && (
        <div className="mt-4 border-t border-slate-100 pt-4">
          <p className="text-sm font-bold text-slate-700 mb-2">✏️ 마감 일정 편집 (세무 신고 등)</p>
          <p className="text-[11px] text-slate-400 mb-2">주총·공시 일정은 "감사공시결과" 메뉴에서 관리됩니다.</p>
          <div className="space-y-2">
            {deadlines.map((x) => (
              <div key={x.id} className="flex items-center gap-2 flex-wrap">
                <EditableText value={x.date} edit={true} onChange={up(x.id, "date")} inputClassName="!w-32 !text-sm" />
                <EditableSelect value={x.tag || "신고"} edit={true} options={TAG_OPTS} onChange={up(x.id, "tag")} />
                <input className="ed-input !text-sm flex-1 min-w-[160px]" value={x.title} placeholder="내용" onChange={(e) => up(x.id, "title")(e.target.value)} />
                <input className="ed-input !text-sm !w-28" value={x.targets || ""} placeholder="대상" onChange={(e) => up(x.id, "targets")(e.target.value)} />
                <DeleteButton onClick={() => removeItem("deadlines", x.id)} />
              </div>
            ))}
            {deadlines.length === 0 && <p className="text-xs text-slate-400">등록된 마감 일정이 없습니다. 아래 버튼으로 추가하세요.</p>}
          </div>
          <AddButton onClick={() => addItem("deadlines", { title: "새 신고 마감", date: `${today.slice(0, 7)}-10`, tag: "원천세", targets: "전 고객사" })}>+ 마감 일정 추가</AddButton>
        </div>
      )}
    </Card>
  );
}
