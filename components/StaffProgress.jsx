import { Card, SectionTitle, ProgressBar } from "./ui";
import { staff } from "@/lib/data";

export default function StaffProgress() {
  return (
    <Card className="p-5">
      <SectionTitle icon="👥" title="담당자별 진행률" desc="배정 대비 완료 업무" />
      <div className="space-y-4">
        {staff.map((p) => {
          const rate = p.assigned ? Math.round((p.done / p.assigned) * 100) : 0;
          const color =
            rate >= 80 ? "bg-emerald-500" : rate >= 50 ? "bg-brand-500" : "bg-amber-500";
          return (
            <div key={p.id}>
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-slate-700">{p.name}</span>
                  <span className="text-xs text-slate-400">{p.role}</span>
                </div>
                <span className="text-xs text-slate-500 tabular-nums">
                  {p.done}/{p.assigned}건 · <span className="font-bold text-slate-700">{rate}%</span>
                </span>
              </div>
              <ProgressBar value={rate} colorClass={color} />
            </div>
          );
        })}
      </div>
    </Card>
  );
}
