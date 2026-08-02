"use client";

import { Card, SectionTitle, ProgressBar } from "./ui";
import { useData } from "@/lib/store";
import { TIMESHEET_PERSONS } from "@/lib/timesheetData";

const num = (n) => (n || 0).toLocaleString("ko-KR");
const COLORS = ["bg-sky-500", "bg-blue-500", "bg-emerald-500", "bg-violet-500", "bg-amber-500", "bg-rose-500", "bg-teal-500"];

export default function TimeBurn() {
  const { data } = useData();
  const timelog = data.timelog || [];
  const totalEst = (data.timesheet || []).reduce((a, r) => a + (r.est26 || 0), 0);
  const totalLogged = timelog.reduce((a, e) => a + (Number(e.hours) || 0), 0);
  const overall = totalEst ? Math.round((totalLogged / totalEst) * 100) : 0;

  const perPerson = TIMESHEET_PERSONS.map((p) => ({
    p,
    h: timelog.reduce((a, e) => a + (e.person === p ? Number(e.hours) || 0 : 0), 0),
  }));
  const maxH = Math.max(1, ...perPerson.map((x) => x.h));

  return (
    <Card className="p-5">
      <SectionTitle icon="📈" title="투입시간 소진율" desc="'26 예상 대비 실제 입력 시간" />
      <div className="mb-4">
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-sm text-slate-600">전체 소진율</span>
          <span className="text-sm tabular-nums text-slate-500">
            {num(totalLogged)} / {num(totalEst)} h · <span className="font-bold text-slate-800">{overall}%</span>
          </span>
        </div>
        <ProgressBar value={overall} colorClass={overall >= 90 ? "bg-rose-500" : overall >= 60 ? "bg-amber-500" : "bg-emerald-500"} />
      </div>

      <div className="space-y-2.5">
        <div className="text-xs font-semibold text-slate-400">담당자별 입력시간</div>
        {perPerson.map((x, i) => (
          <div key={x.p} className="flex items-center gap-2">
            <span className="w-16 text-sm text-slate-600 shrink-0">{x.p}</span>
            <div className="flex-1 h-2.5 rounded-full bg-slate-100 overflow-hidden">
              <div className={`h-full rounded-full ${COLORS[i % COLORS.length]}`} style={{ width: `${(x.h / maxH) * 100}%` }} />
            </div>
            <span className="w-14 text-right text-xs tabular-nums text-slate-500 shrink-0">{num(x.h)} h</span>
          </div>
        ))}
      </div>
      <p className="text-xs text-slate-400 mt-4">인별 타임시트 입력이 쌓이면 자동으로 반영됩니다.</p>
    </Card>
  );
}
