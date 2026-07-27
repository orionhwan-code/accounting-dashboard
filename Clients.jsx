import { Card, SectionTitle, StatusBadge } from "./ui";
import { clients } from "@/lib/data";

export default function Clients() {
  return (
    <Card className="p-5">
      <SectionTitle icon="🏢" title="고객사별 기장 현황" desc="관리 중인 고객사 처리 상태" />
      <div className="grid sm:grid-cols-2 gap-3">
        {clients.map((c) => (
          <div key={c.id} className="rounded-xl border border-slate-100 p-3.5 hover:border-brand-100 hover:bg-brand-50/30 transition">
            <div className="flex items-center justify-between mb-1.5">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-slate-800">{c.name}</span>
                <span className="text-[11px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-500">
                  {c.type}
                </span>
              </div>
              <StatusBadge status={c.status} />
            </div>
            <p className="text-xs text-slate-400">
              담당 {c.manager} · {c.memo}
            </p>
          </div>
        ))}
      </div>
    </Card>
  );
}
