import { Card, SectionTitle } from "./ui";
import { notices } from "@/lib/data";

export default function Notices() {
  return (
    <Card className="p-5">
      <SectionTitle icon="📢" title="공지사항" desc="법인 내부 알림" />
      <ul className="divide-y divide-slate-100">
        {notices.map((n) => (
          <li key={n.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
            {n.important ? (
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-500 text-white shrink-0">
                중요
              </span>
            ) : (
              <span className="w-1.5 h-1.5 rounded-full bg-slate-300 shrink-0 ml-1.5 mr-1.5" />
            )}
            <span className="text-sm text-slate-700 flex-1 min-w-0 truncate">{n.title}</span>
            <span className="text-xs text-slate-400 tabular-nums shrink-0">{n.date.slice(5)}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
