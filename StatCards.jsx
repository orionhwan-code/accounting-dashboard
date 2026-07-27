import { Card } from "./ui";
import { getStats } from "@/lib/data";

function Stat({ label, value, sub, accent, icon }) {
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between">
        <span className="text-sm text-slate-500">{label}</span>
        <span className={`text-lg ${accent}`} aria-hidden>{icon}</span>
      </div>
      <div className="mt-3 flex items-baseline gap-1.5">
        <span className="text-3xl font-extrabold text-slate-900 tabular-nums">{value}</span>
        {sub && <span className="text-sm text-slate-400">{sub}</span>}
      </div>
    </Card>
  );
}

export default function StatCards() {
  const s = getStats();
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      <Stat
        label="이번 주 전체 업무"
        value={s.done}
        sub={`/ ${s.total}건 완료`}
        accent="text-brand-500"
        icon="📋"
      />
      <Stat
        label="업무 진행률"
        value={`${s.rate}%`}
        sub="완료 기준"
        accent="text-emerald-500"
        icon="📊"
      />
      <Stat
        label="관리 고객사"
        value={s.clientsTotal}
        sub="개사"
        accent="text-indigo-500"
        icon="🏢"
      />
      <Stat
        label="마감 임박 신고"
        value={s.soon}
        sub="7일 이내"
        accent="text-rose-500"
        icon="⏰"
      />
    </div>
  );
}
