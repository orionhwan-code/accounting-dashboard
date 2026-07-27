"use client";

import { Card, SectionTitle, STATUS_STYLE } from "./ui";
import { useData } from "@/lib/store";
import { computeStats } from "@/lib/data";

export default function StatusBreakdown() {
  const { data } = useData();
  const s = computeStats(data);
  const order = ["완료", "진행중", "대기", "보류"];
  const total = s.total || 1;

  return (
    <Card className="p-5">
      <SectionTitle icon="🧩" title="업무 상태 분포" desc="이번 주 업무 기준 (자동 집계)" />

      <div className="flex w-full h-3 rounded-full overflow-hidden mb-5 bg-slate-100">
        {order.map((k) => {
          const v = s.byStatus[k];
          if (!v) return null;
          return (
            <div key={k} className={STATUS_STYLE[k].bar} style={{ width: `${(v / total) * 100}%` }} title={`${k} ${v}건`} />
          );
        })}
      </div>

      <div className="grid grid-cols-2 gap-3">
        {order.map((k) => (
          <div key={k} className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2.5">
            <div className="flex items-center gap-2">
              <span className={`w-2.5 h-2.5 rounded-full ${STATUS_STYLE[k].dot}`} />
              <span className="text-sm text-slate-600">{k}</span>
            </div>
            <span className="text-base font-bold text-slate-800 tabular-nums">{s.byStatus[k]}</span>
          </div>
        ))}
      </div>
    </Card>
  );
}
