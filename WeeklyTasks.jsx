"use client";

import { useState } from "react";
import { Card, SectionTitle, StatusBadge, PRIORITY_STYLE } from "./ui";
import { weeklyTasks } from "@/lib/data";

const FILTERS = ["전체", "완료", "진행중", "대기", "보류"];

export default function WeeklyTasks() {
  const [filter, setFilter] = useState("전체");
  const rows = filter === "전체" ? weeklyTasks : weeklyTasks.filter((t) => t.status === filter);

  return (
    <Card className="p-5">
      <SectionTitle
        icon="📝"
        title="주간 업무 현황"
        desc="이번 주 전체 업무 목록"
        right={
          <div className="flex gap-1 flex-wrap">
            {FILTERS.map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition ${
                  filter === f
                    ? "bg-brand-500 text-white"
                    : "bg-slate-100 text-slate-500 hover:bg-slate-200"
                }`}
              >
                {f}
              </button>
            ))}
          </div>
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
            </tr>
          </thead>
          <tbody>
            {rows.map((t) => (
              <tr key={t.id} className="border-b border-slate-50 hover:bg-slate-50/70">
                <td className="py-2.5 px-2 text-slate-800 font-medium">{t.title}</td>
                <td className="py-2.5 px-2 text-slate-500 whitespace-nowrap">{t.client}</td>
                <td className="py-2.5 px-2 text-slate-500 whitespace-nowrap">{t.owner}</td>
                <td className="py-2.5 px-2 text-slate-500 whitespace-nowrap tabular-nums">
                  {t.due.slice(5)}
                </td>
                <td className="py-2.5 px-2 whitespace-nowrap">
                  <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border ${PRIORITY_STYLE[t.priority]}`}>
                    {t.priority}
                  </span>
                </td>
                <td className="py-2.5 px-2 whitespace-nowrap">
                  <StatusBadge status={t.status} />
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={6} className="py-8 text-center text-slate-400 text-sm">
                  해당 상태의 업무가 없습니다.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
