"use client";

import { Card, SectionTitle, ProgressBar } from "./ui";
import { useData } from "@/lib/store";

// 감사 진행현황(audit)을 인차지별로 집계하여 진행률 표시
export default function StaffProgress() {
  const { data } = useData();
  const audit = data.audit || [];

  const map = {};
  audit.forEach((r) => {
    const key = r.incharge || "미지정";
    map[key] = map[key] || { assigned: 0, done: 0, eqcr: 0, est: 0 };
    map[key].assigned += 1;
    if (r.opinionFixed) map[key].done += 1;
    if (r.eqcr === "Y") map[key].eqcr += 1;
    map[key].est += r.est26 || 0;
  });
  const rows = Object.entries(map).sort((a, b) => b[1].assigned - a[1].assigned);

  return (
    <Card className="p-5">
      <SectionTitle icon="👥" title="인차지별 진행률" desc="감사 진행현황 기준 · 감사의견 확정 비율" />
      <div className="space-y-4">
        {rows.map(([name, v]) => {
          const rate = v.assigned ? Math.round((v.done / v.assigned) * 100) : 0;
          const color = rate >= 80 ? "bg-emerald-500" : rate >= 50 ? "bg-brand-500" : "bg-amber-500";
          return (
            <div key={name}>
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-slate-700">{name}</span>
                  <span className="text-xs text-slate-400">배정 {v.assigned}건 · EQCR {v.eqcr}</span>
                </div>
                <span className="text-xs text-slate-500 tabular-nums">
                  확정 {v.done}/{v.assigned} · <span className="font-bold text-slate-700">{rate}%</span>
                </span>
              </div>
              <ProgressBar value={rate} colorClass={color} />
            </div>
          );
        })}
        {rows.length === 0 && <p className="text-sm text-slate-400">감사 데이터가 없습니다.</p>}
      </div>
      <p className="text-xs text-slate-400 mt-4">감사의견이 "확정"으로 바뀌면 진행률이 자동으로 올라갑니다.</p>
    </Card>
  );
}
