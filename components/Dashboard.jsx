"use client";

import { DataProvider, useData } from "@/lib/store";
import { TIMESHEET_PERSONS } from "@/lib/timesheetData";
import { DEFAULT_NAV_ORDER } from "@/lib/nav";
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

function sectionNode(id) {
  if (id === "notices") return <Notices />;
  if (id === "summary")
    return (
      <>
        <StatCards />
        <div className="grid lg:grid-cols-2 gap-4 mt-5">
          <StatusBreakdown />
          <StaffProgress />
        </div>
      </>
    );
  if (id === "audit") return <AuditStatus />;
  if (id === "overview") return <AuditOverview />;
  if (id === "disclosure") return <Disclosure />;
  if (id === "schedule") return <ScheduleCalendar />;
  if (id === "timesheet") return <Timesheet />;
  if (id.startsWith("person_")) {
    const i = parseInt(id.slice(7), 10);
    const person = TIMESHEET_PERSONS[i];
    return person ? <PersonSheet fixedPerson={person} /> : null;
  }
  return null;
}

function Body() {
  const { data } = useData();
  const order = data.navOrder && data.navOrder.length ? data.navOrder : DEFAULT_NAV_ORDER;
  return (
    <main className="min-h-screen pb-16">
      <Header />
      <StickyNav />
      <div className="max-w-6xl mx-auto px-5 sm:px-8 pt-6">
        {order.map((id) => (
          <section key={id} id={id} className="scroll-mt-20 mb-5">
            {sectionNode(id)}
          </section>
        ))}
        <footer className="text-center text-xs text-slate-400 mt-8">
          © 2026 중앙 회계법인 · 업무관리 보드 &nbsp;|&nbsp; 편집 모드에서 메뉴 순서를 좌우로 옮길 수 있어요.
        </footer>
      </div>
      <EditToolbar />
    </main>
  );
}

export default function Dashboard() {
  return (
    <DataProvider>
      <Body />
    </DataProvider>
  );
}
