import { firm } from "@/lib/data";

export default function Header() {
  const dateLabel = "2026년 7월 27일 (월)";
  return (
    <header className="bg-gradient-to-r from-brand-700 to-brand-500 text-white">
      <div className="max-w-6xl mx-auto px-5 sm:px-8 py-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-white/15 backdrop-blur flex items-center justify-center text-xl font-black">
              세림
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-bold tracking-tight">
                {firm.name} · {firm.team}
              </h1>
              <p className="text-white/70 text-xs sm:text-sm mt-0.5">{firm.weekLabel}</p>
            </div>
          </div>
          <div className="text-right">
            <div className="text-xs text-white/60">오늘</div>
            <div className="text-sm font-semibold">{dateLabel}</div>
          </div>
        </div>

        <nav className="mt-5 flex flex-wrap gap-1.5">
          {["요약 대시보드", "주간 업무", "고객사 현황", "세무 마감", "공지사항"].map((m, i) => (
            <span
              key={m}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition ${
                i === 0 ? "bg-white text-brand-700" : "bg-white/10 text-white/85 hover:bg-white/20"
              }`}
            >
              {m}
            </span>
          ))}
        </nav>
      </div>
    </header>
  );
}
