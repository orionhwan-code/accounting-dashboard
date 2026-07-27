"use client";

import { useState } from "react";
import { Card, SectionTitle, StatusBadge, PRIORITY_STYLE } from "./ui";
import { useData } from "@/lib/store";
import { OPTIONS } from "@/lib/data";
import { EditableText, EditableSelect, DeleteButton, AddButton } from "./editable";

const FILTERS = ["전체", "완료", "진행중", "대기", "보류"];

export default function WeeklyTasks() {
  const { data, edit, updateItem, addItem, removeItem } = useData();
  const [filter, setFilter] = useState("전체");
  const rows = filter === "전체" ? data.weeklyTasks : data.weeklyTasks.filter((t) => t.status === filter);

  const up = (id, key) => (v) => updateItem("weeklyTasks", id, key, v);

  return (
    <Card className="p-5">
      <SectionTitle
        icon="📝"
        title="주간 업무 현황"
        desc="이번 주 전체 업무 목록"
        right={
          !edit && (
            <div className="flex gap-1 flex-wrap">
              {FILTERS.map((f) => (
                <button
                  key={f}
                  onClick={() => setFilter(f)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition ${
                    filter === f ? "bg-brand-500 text-white" : "bg-slate-100 text-slate-500 hover:bg-slate-200"
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          )
        }
      />

      <div className="overflow-x-auto -mx-1">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-slate-400 border-b border-slate-100">
              <th className="font-medium py-2 px-2">업무</th>
              <th className="font-medium py-2 px-2 whitespace-nowrap">고객사</th>
              <th className="font-medium py-2 px-2 whitespace-nowrap">담당</th>
              <th className="font-medium py-2 px-2 whitespace-nowrap">마감</th>
              <th className="font-medium py-2 px-2 whitespace-nowrap">중요도</th>
              <th className="font-medium py-2 px-2 whitespace-nowrap">상태</th>
              {edit && <th className="py-2 px-2"></th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((t) => (
              <tr key={t.id} className="border-b border-slate-50 hover:bg-slate-50/70 align-top">
                <td className="py-2.5 px-2 text-slate-800 font-medium min-w-[180px]">
                  <EditableText value={t.title} edit={edit} onChange={up(t.id, "title")} />
                </td>
                <td className="py-2.5 px-2 text-slate-500 whitespace-nowrap">
                  <EditableText value={t.client} edit={edit} onChange={up(t.id, "client")} inputClassName="!w-28" />
                </td>
                <td className="py-2.5 px-2 text-slate-500 whitespace-nowrap">
                  <EditableText value={t.owner} edit={edit} onChange={up(t.id, "owner")} inputClassName="!w-20" />
                </td>
                <td className="py-2.5 px-2 text-slate-500 whitespace-nowrap tabular-nums">
                  {edit ? (
                    <EditableText value={t.due} edit={edit} onChange={up(t.id, "due")} inputClassName="!w-28" />
                  ) : (
                    t.due.slice(5)
                  )}
                </td>
                <td className="py-2.5 px-2 whitespace-nowrap">
                  <EditableSelect
                    value={t.priority}
                    edit={edit}
                    options={OPTIONS.priority}
                    onChange={up(t.id, "priority")}
                    renderValue={(v) => (
                      <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border ${PRIORITY_STYLE[v]}`}>{v}</span>
                    )}
                  />
                </td>
                <td className="py-2.5 px-2 whitespace-nowrap">
                  <EditableSelect
                    value={t.status}
                    edit={edit}
                    options={OPTIONS.status}
                    onChange={up(t.id, "status")}
                    renderValue={(v) => <StatusBadge status={v} />}
                  />
                </td>
                {edit && (
                  <td className="py-2.5 px-2">
                    <DeleteButton onClick={() => removeItem("weeklyTasks", t.id)} />
                  </td>
                )}
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={edit ? 7 : 6} className="py-8 text-center text-slate-400 text-sm">
                  해당 상태의 업무가 없습니다.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {edit && (
        <AddButton
          onClick={() =>
            addItem("weeklyTasks", {
              title: "새 업무",
              client: "-",
              owner: "담당자",
              due: "2026-07-31",
              status: "대기",
              priority: "보통",
            })
          }
        >
          + 업무 추가
        </AddButton>
      )}
    </Card>
  );
}
