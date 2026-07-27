"use client";

import { DataProvider } from "@/lib/store";
import Header from "./Header";
import StickyNav from "./StickyNav";
import StatCards from "./StatCards";
import AuditStatus from "./AuditStatus";
import AuditOverview from "./AuditOverview";
import Disclosure from "./Disclosure";
import ScheduleCalendar from "./ScheduleCalendar";
import Timesheet from "./Timesheet";
import PersonSheet from "./PersonSheet";
import StatusBreakdown from "./StatusBreakdown";
import StaffProgress from "./StaffProgress";
import Notices from "./Notices";
import EditToolbar from "./EditToolbar";

export default function Dashboard() {
  return (
    <DataProvider>
      <main className="min-h-screen pb-16">
        <Header />
        <StickyNav />

        <div className="max-w-6xl mx-auto px-5 sm:px-8 pt-6">
          <section id="notices" className="scroll-mt-20 mb-5">
            <Notices />
          </section>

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

          <section id="overview" className="scroll-mt-20 mb-5">
            <AuditOverview />
          </section>

          <section id="disclosure" className="scroll-mt-20 mb-5">
            <Disclosure />
          </section>

          <section id="schedule" className="scroll-mt-20 mb-5">
            <ScheduleCalendar />
          </section>

          <section id="timesheet" className="scroll-mt-20 mb-5">
            <Timesheet />
          </section>

          <section id="person" className="scroll-mt-20 mb-5">
            <PersonSheet />
          </section>

          <footer className="text-center text-xs text-slate-400 mt-8">
            © 2026 중앙 회계법인 · 업무관리 보드 &nbsp;|&nbsp; 우측 하단 "편집하기"로 내용을 바꿀 수 있어요.
          </footer>
        </div>

        <EditToolbar />
      </main>
    </DataProvider>
  );
}
