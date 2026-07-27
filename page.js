import Header from "@/components/Header";
import StatCards from "@/components/StatCards";
import StatusBreakdown from "@/components/StatusBreakdown";
import StaffProgress from "@/components/StaffProgress";
import WeeklyTasks from "@/components/WeeklyTasks";
import Deadlines from "@/components/Deadlines";
import Clients from "@/components/Clients";
import Notices from "@/components/Notices";
import CoreValues from "@/components/CoreValues";

export default function Page() {
  return (
    <main className="min-h-screen pb-16">
      <Header />

      <div className="max-w-6xl mx-auto px-5 sm:px-8 -mt-4">
        {/* 요약 지표 */}
        <section className="mb-5">
          <StatCards />
        </section>

        {/* 상태 분포 + 담당자 진행률 */}
        <section className="grid lg:grid-cols-2 gap-4 mb-5">
          <StatusBreakdown />
          <StaffProgress />
        </section>

        {/* 주간 업무 (풀 폭) */}
        <section className="mb-5">
          <WeeklyTasks />
        </section>

        {/* 세무 마감 + 공지 */}
        <section className="grid lg:grid-cols-2 gap-4 mb-5">
          <Deadlines />
          <Notices />
        </section>

        {/* 고객사 현황 */}
        <section className="mb-5">
          <Clients />
        </section>

        {/* 핵심 가치 */}
        <section className="mb-5">
          <CoreValues />
        </section>

        <footer className="text-center text-xs text-slate-400 mt-8">
          © 2026 세림 회계법인 · 업무관리 보드 &nbsp;|&nbsp; 샘플 데이터로 구성된 데모 화면입니다.
        </footer>
      </div>
    </main>
  );
}
