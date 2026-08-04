import { TIMESHEET_PERSONS } from "./timesheetData";

// 메뉴 id → 표시 이름
export const NAV_LABELS = {
  notices: "공지사항",
  summary: "요약 대시보드",
  audit: "감사 진행현황",
  overview: "감사총괄",
  disclosure: "감사공시결과",
  schedule: "스케줄",
  timesheet: "타임시트",
  invest: "투자자산",
  changelog: "변경 이력",
  users: "사용자 관리",
};
// 사람별 인별시트 메뉴 (person_0 ... person_N)
TIMESHEET_PERSONS.forEach((p, i) => {
  NAV_LABELS["person_" + i] = p;
});

export const PERSON_IDS = TIMESHEET_PERSONS.map((_, i) => "person_" + i);

export const DEFAULT_NAV_ORDER = [
  "notices",
  "summary",
  "audit",
  "overview",
  "disclosure",
  "schedule",
  "timesheet",
  ...PERSON_IDS,
  "invest",
  "changelog",
  "users",
];
