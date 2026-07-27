"use client";

import { DataProvider } from "@/lib/store";
import Header from "./Header";
import StickyNav from "./StickyNav";
import StatCards from "./StatCards";
import AuditStatus from "./AuditStatus";
import StatusBreakdown from "./StatusBreakdown";
import StaffProgress from "./StaffProgress";
import WeeklyTasks from "./WeeklyTasks";
import Deadlines from "./Deadlines";
import Clients from "./Clients";
import Notices from "./Notices";
import CoreValues from "./CoreValues";
import EditToolbar from "./EditToolbar";

export default function Dashboard() {
  return (
    <DataProvider>
      <main className="min-h-screen pb-16">
        <Header />
        <StickyNav />

        <div className="max-w-6xl mx-auto px-5 sm:px-8 pt-6">
          <section id="summary" className="scroll-mt-20 mb-5">
            <StatCards />
          </section>

          <section className="grid lg:grid-cols-2 gap-4 mb-5">
            <StatusBreakdown />
            <StaffProgress />
          </section>

          <section id="audit" className="scroll-mt-20 mb-5">
            <AuditStatus />
          </section>

          <section id="weekly" className="scroll-mt-20 mb-5">
            <WeeklyTasks />
          </section>

          <section id="clients" className="scroll-mt-20 mb-5">
            <Clients />
          </section>

          <section className="grid lg:grid-cols-2 gap-4 mb-5">
            <div id="deadlines" className="scroll-mt-20">
              <Deadlines />
            </div>
            <div id="notices" className="scroll-mt-20">
              <Notices />
            </div>
          </section>

          <section className="mb-5">
            <CoreValues />
          </section>

          <footer className="text-center text-xs text-slate-400 mt-8">
            © 2026 세림 회계법인 · 업무관리 보드 &nbsp;|&nbsp; 우측 하단 "편집하기"로 내용을 바꿀 수 있어요.
          </footer>
        </div>

        <EditToolbar />
      </main>
    </DataProvider>
  );
}
