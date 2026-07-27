import { Card, SectionTitle } from "./ui";
import { deadlines, daysUntil } from "@/lib/data";

const TAG_COLOR = {
  원천세: "bg-blue-50 text-blue-700",
  법인세: "bg-indigo-50 text-indigo-700",
  지급명세서: "bg-emerald-50 text-emerald-700",
  "4대보험": "bg-violet-50 text-violet-700",
  부가세: "bg-amber-50 text-amber-700",
};

export default function Deadlines() {
  const sorted = [...deadlines].sort((a, b) => daysUntil(a.date) - daysUntil(b.date));
  return (
    <Card className="p-5">
      <SectionTitle icon="🗓️" title="세무 신고 마감 일정" desc="다가오는 신고·납부 기한" />
      <ul className="space-y-2.5">
        {sorted.map((d) => {
          const left = daysUntil(d.date);
          const urgent = left <= 5;
          return (
            <li
              key={d.id}
              className="flex items-center gap-3 rounded-xl border border-slate-100 px-3.5 py-3 hover:bg-slate-50 transition"
            >
              <div
                className={`flex flex-col items-center justify-center w-14 h-14 rounded-xl shrink-0 ${
                  urgent ? "bg-rose-500 text-white" : "bg-slate-100 text-slate-600"
                }`}
              >
                <span className="text-[10px] leading-none opacity-80">D-</span>
                <span className="text-lg font-extrabold leading-tight tabular-nums">{left}</span>
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-md ${TAG_COLOR[d.tag] || "bg-slate-100 text-slate-600"}`}>
                    {d.tag}
                  </span>
                  <span className="text-sm font-semibold text-slate-800 truncate">{d.title}</span>
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  {d.date} · 대상: {d.targets}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
