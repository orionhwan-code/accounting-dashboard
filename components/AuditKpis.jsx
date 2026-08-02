"use client";

import { useEffect, useState } from "react";
import { Card } from "./ui";
import { useData } from "@/lib/store";
import { auditSummary } from "@/lib/auditData";
import { collectDeadlines } from "./DeadlineAlert";

const num = (n) => (n || 0).toLocaleString("ko-KR");

function Kpi({ label, value, sub, icon, accent }) {
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between">
        <span className="text-sm text-slate-500">{label}</span>
        <span className={`text-lg ${accent}`} aria-hidden>{icon}</span>
      </div>
      <div className="mt-3 text-2xl sm:text-3xl font-extrabold text-slate-900 tabular-nums">{value}</div>
      {sub && <div className="text-xs text-slate-400 mt-1">{sub}</div>}
    </Card>
  );
}

export default function AuditKpis() {
  const { data } = useData();
  const s = auditSummary(data.audit || []);
  const totalEst = (data.timesheet || []).reduce((a, r) => a + (r.est26 || 0), 0);
  const logged = (data.timelog || []).reduce((a, e) => a + (Number(e.hours) || 0), 0);
  const burn = totalEst ? Math.round((logged / totalEst) * 100) : 0;

  const [soonCount, setSoonCount] = useState(0);
  useEffect(() => {
    const d = new Date();
    const p = (n) => String(n).padStart(2, "0");
    const ts = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
    setSoonCount(collectDeadlines(data, ts).filter((x) => x.d >= 0 && x.d <= 7).length);
  }, [data]);

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      <Kpi label="총 감사계약" value={`${s.total} 건`} sub={`계속 ${s.contCount} · 신규 ${s.newCount}`} icon="📑" accent="text-brand-500" />
      <Kpi label="감사의견 확정" value={`${s.opinionFixed}/${s.total}`} sub={`확정률 ${s.total ? Math.round((s.opinionFixed / s.total) * 100) : 0}%`} icon="✅" accent="text-teal-500" />
      <Kpi label="투입시간 소진율" value={`${burn}%`} sub={`${num(logged)} / ${num(totalEst)} h`} icon="⏱️" accent="text-sky-500" />
      <Kpi label="마감 임박(7일)" value={`${soonCount} 건`} sub="신고·주총·공시" icon="⏰" accent="text-rose-500" />
    </div>
  );
}
