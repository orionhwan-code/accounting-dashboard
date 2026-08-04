"use client";

import { DataProvider, useData } from "@/lib/store";
import { TIMESHEET_PERSONS } from "@/lib/timesheetData";
import { DEFAULT_NAV_ORDER } from "@/lib/nav";
import Header from "./Header";
import StickyNav from "./StickyNav";
import GlobalSearch from "./GlobalSearch";
import DeadlineAlert from "./DeadlineAlert";
import AuditKpis from "./AuditKpis";
import TimeBurn from "./TimeBurn";
import AuditStatus from "./AuditStatus";
import AuditOverview from "./AuditOverview";
import Disclosure from "./Disclosure";
import ScheduleCalendar from "./ScheduleCalendar";
import Timesheet from "./Timesheet";
import TossInvest from "./TossInvest";
import PersonSheet from "./PersonSheet";
import StaffProgress from "./StaffProgress";
import Notices from "./Notices";
import Changelog from "./Changelog";
import UserAdmin from "./UserAdmin";
import EditToolbar from "./EditToolbar";

function sectionNode(id) {
  if (id === "notices") return <Notices />;
  if (id === "summary")
    return (
      <div className="space-y-4">
        <DeadlineAlert />
        <AuditKpis />
        <div className="grid lg:grid-cols-2 gap-4">
          <StaffProgress />
          <TimeBurn />
        </div>
      </div>
    );
  if (id === "audit") return <AuditStatus />;
  if (id === "overview") return <AuditOverview />;
  if (id === "disclosure") return <Disclosure />;
  if (id === "schedule") return <ScheduleCalendar />;
  if (id === "timesheet") return <Timesheet />;
  if (id === "invest") return <TossInvest />;
  if (id === "changelog") return <Changelog />;
  if (id === "users") return <UserAdmin />;
  if (id.startsWith("person_")) {
    const i = parseInt(id.slice(7), 10);
    const person = TIMESHEET_PERSONS[i];
    return person ? <PersonSheet fixedPerson={person} /> : null;
  }
  return null;
}

function Body() {
  const { data, role } = useData();
  const isAdmin = role === "super" || role === "admin";
  let order = data.navOrder && data.navOrder.length ? data.navOrder : DEFAULT_NAV_ORDER;
  if (!isAdmin) order = order.filter((id) => id !== "users");
  return (
    <main className="min-h-screen pb-16">
      <Header />
      <StickyNav />
      <div className="max-w-6xl mx-auto px-5 sm:px-8 pt-4">
        <div className="mb-4">
          <GlobalSearch />
        </div>
        {order.map((id) => (
          <section key={id} id={id} className="scroll-mt-24 mb-5">
            {sectionNode(id)}
          </section>
        ))}
        <footer className="text-center text-xs text-slate-400 mt-8">
          © 2026 중앙 회계법인 · 업무관리 보드 &nbsp;|&nbsp; 편집 모드에서 메뉴 순서·내용을 바꿀 수 있어요.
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
