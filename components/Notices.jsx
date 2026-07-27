"use client";

import { Card, SectionTitle } from "./ui";
import { useData } from "@/lib/store";
import { EditableText, DeleteButton, AddButton } from "./editable";
import ExcelButton from "./ExcelButton";
import { downloadExcel } from "@/lib/exportExcel";

export default function Notices() {
  const { data, edit, updateItem, addItem, removeItem } = useData();
  const up = (id, key) => (v) => updateItem("notices", id, key, v);

  const exportXlsx = () =>
    downloadExcel(
      "공지사항.xlsx",
      data.notices.map((n) => ({ 중요: n.important ? "중요" : "", 제목: n.title, 날짜: n.date })),
      "공지사항"
    );

  return (
    <Card className="p-5">
      <SectionTitle icon="📢" title="공지사항" desc="법인 내부 알림" right={<ExcelButton onClick={exportXlsx} />} />
      <ul className="divide-y divide-slate-100">
        {data.notices.map((n) => (
          <li key={n.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
            {edit ? (
              <button
                type="button"
                onClick={() => updateItem("notices", n.id, "important", !n.important)}
                className={`text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0 ${n.important ? "bg-rose-500 text-white" : "bg-slate-200 text-slate-500"}`}
                title="중요 표시 켜기/끄기"
              >
                중요
              </button>
            ) : n.important ? (
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-500 text-white shrink-0">중요</span>
            ) : (
              <span className="w-1.5 h-1.5 rounded-full bg-slate-300 shrink-0 ml-1.5 mr-1.5" />
            )}
            <span className="text-sm text-slate-700 flex-1 min-w-0">
              <EditableText value={n.title} edit={edit} onChange={up(n.id, "title")} />
            </span>
            {edit ? (
              <EditableText value={n.date} edit={edit} onChange={up(n.id, "date")} inputClassName="!w-28 !text-xs" />
            ) : (
              <span className="text-xs text-slate-400 tabular-nums shrink-0">{n.date.slice(5)}</span>
            )}
            {edit && <DeleteButton onClick={() => removeItem("notices", n.id)} />}
          </li>
        ))}
      </ul>
      {edit && (
        <AddButton onClick={() => addItem("notices", { title: "새 공지", date: "2026-07-27", important: false })}>
          + 공지 추가
        </AddButton>
      )}
    </Card>
  );
}
