import TossInvest from "@/components/TossInvest";
import TossScanner from "@/components/TossScanner";

export const metadata = {
  title: "토스증권 투자 보드",
  description: "토스증권 Open API 실시간 시세 · 보유 포트폴리오",
};

export default function TossPage() {
  return (
    <main className="min-h-screen bg-slate-50">
      {/* 자체 헤더 */}
      <header className="bg-[#3182F6] text-white">
        <div className="max-w-5xl mx-auto px-4 py-5 flex items-center gap-3">
          <span className="flex items-center justify-center w-10 h-10 rounded-xl bg-white/15 text-xl font-bold">T</span>
          <div>
            <h1 className="text-lg font-bold leading-tight">토스증권 투자 보드</h1>
            <p className="text-xs text-white/70">Toss Securities Open API · 실시간 시세 &amp; 포트폴리오</p>
          </div>
        </div>
      </header>

      {/* 본문 */}
      <div className="max-w-5xl mx-auto px-4 py-6 space-y-8">
        <TossInvest />
        <TossScanner />
      </div>

      <footer className="max-w-5xl mx-auto px-4 py-8 text-center text-[11px] text-slate-400">
        데이터 제공: 토스증권 Open API · 투자 판단의 책임은 본인에게 있습니다.
      </footer>
    </main>
  );
}
