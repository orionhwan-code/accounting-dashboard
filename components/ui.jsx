// 공용 UI 프리미티브

export function Card({ children, className = "" }) {
  return (
    <div className={`rounded-2xl bg-white border border-slate-200/80 shadow-sm ${className}`}>
      {children}
    </div>
  );
}

export function SectionTitle({ icon, title, desc, right }) {
  return (
    <div className="flex items-start justify-between gap-3 mb-4">
      <div className="flex items-center gap-2.5">
        {icon && <span className="text-xl leading-none" aria-hidden>{icon}</span>}
        <div>
          <h2 className="text-[15px] font-bold text-slate-800">{title}</h2>
          {desc && <p className="text-xs text-slate-400 mt-0.5">{desc}</p>}
        </div>
      </div>
      {right}
    </div>
  );
}

// 상태별 색상 토큰
export const STATUS_STYLE = {
  완료: { text: "text-emerald-700", bg: "bg-emerald-50", dot: "bg-emerald-500", bar: "bg-emerald-500" },
  진행중: { text: "text-blue-700", bg: "bg-blue-50", dot: "bg-blue-500", bar: "bg-blue-500" },
  대기: { text: "text-amber-700", bg: "bg-amber-50", dot: "bg-amber-500", bar: "bg-amber-500" },
  보류: { text: "text-slate-600", bg: "bg-slate-100", dot: "bg-slate-400", bar: "bg-slate-400" },
};

export const PRIORITY_STYLE = {
  높음: "text-rose-700 bg-rose-50 border-rose-200",
  보통: "text-amber-700 bg-amber-50 border-amber-200",
  낮음: "text-slate-600 bg-slate-100 border-slate-200",
};

export function StatusBadge({ status }) {
  const s = STATUS_STYLE[status] || STATUS_STYLE["보류"];
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold ${s.text} ${s.bg}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} />
      {status}
    </span>
  );
}

export function ProgressBar({ value, colorClass = "bg-brand-500" }) {
  return (
    <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
      <div
        className={`h-full rounded-full bar-anim ${colorClass}`}
        style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
      />
    </div>
  );
}
