"use client";

import { Card, SectionTitle } from "./ui";
import { useData } from "@/lib/store";
import { daysUntil, OPTIONS } from "@/lib/data";
import { EditableText, EditableSelect, DeleteButton, AddButton } from "./editable";

const TAG_COLOR = {
  원천세: "bg-blue-50 text-blue-700",
  법인세: "bg-indigo-50 text-indigo-700",
  지급명세서: "bg-emerald-50 text-emerald-700",
  "4대보험": "bg-violet-50 text-violet-700",
  부가세: "bg-amber-50 text-amber-700",
};

export default function Deadlines() {
  const { data, edit, updateItem, addItem, removeItem } = useData();
  const today = data.firm?.today;
  const list = edit ? data.deadlines : [...data.deadlines].sort((a, b) => daysUntil(a.date, today) - daysUntil(b.date, today));
  const up = (id, key) => (v) => updateItem("deadlines", id, key, v);

  return (
    <Card className="p-5">
      <SectionTitle icon="🗓️" title="세무 신고 마감 일정" desc="다가오는 신고·납부 기한" />
      <ul className="space-y-2.5">
        {list.map((d) => {
          const left = daysUntil(d.date, today);
          const urgent = left <= 5;
          return (
            <li key={d.id} className="flex items-center gap-3 rounded-xl border border-slate-100 px-3.5 py-3">
              <div className={`flex flex-col items-center justify-center w-14 h-14 rounded-xl shrink-0 ${urgent ? "bg-rose-500 text-white" : "bg-slate-100 text-slate-600"}`}>
                <span className="text-[10px] leading-none opacity-80">D-</span>
                <span className="text-lg font-extrabold leading-tight tabular-nums">{Number.isNaN(left) ? "?" : left}</span>
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <EditableSelect
                    value={d.tag}
                    edit={edit}
                    options={OPTIONS.deadlineTag}
                    onChange={up(d.id, "tag")}
                    renderValue={(v) => (
                      <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-md ${TAG_COLOR[v] || "bg-slate-100 text-slate-600"}`}>{v}</span>
                    )}
                  />
                  <span className="text-sm font-semibold text-slate-800 flex-1 min-w-[120px]">
                    <EditableText value={d.title} edit={edit} onChange={up(d.id, "title")} />
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-1 flex items-center gap-1.5 flex-wrap">
                  {edit ? (
                    <>
                      <EditableText value={d.date} edit={edit} onChange={up(d.id, "date")} inputClassName="!w-28 !text-xs" />
                      <span>· 대상:</span>
                      <EditableText value={d.targets} edit={edit} onChange={up(d.id, "targets")} inputClassName="!w-28 !text-xs" />
                    </>
                  ) : (
                    <>{d.date} · 대상: {d.targets}</>
                  )}
                </p>
              </div>
              {edit && <DeleteButton onClick={() => removeItem("deadlines", d.id)} />}
            </li>
          );
        })}
      </ul>
      {edit && (
        <AddButton onClick={() => addItem("deadlines", { title: "새 신고 항목", date: "2026-08-10", tag: "원천세", targets: "전 고객사" })}>
          + 마감 일정 추가
        </AddButton>
      )}
    </Card>
  );
}
