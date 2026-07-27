// ============================================================
// 회계법인 업무관리 대시보드 - 기본(초기) 데이터
// 이 값들은 "초기값"이며, 웹 화면에서 편집한 내용은
// 사용자의 브라우저(localStorage)에 저장됩니다.
// "초기화" 버튼을 누르면 이 파일의 값으로 되돌아갑니다.
// 기준 주간: 2026-07-27(월) ~ 2026-07-31(금)
// ============================================================

export const initialData = {
  firm: {
    name: "세림 회계법인",
    team: "업무관리 보드",
    weekLabel: "2026년 7월 5주차 (7/27 ~ 7/31)",
    dateLabel: "2026년 7월 27일 (월)",
    today: "2026-07-27",
  },

  // 담당자(회계사/직원)
  staff: [
    { id: "s1", name: "김도현", role: "파트너 회계사", assigned: 12, done: 9 },
    { id: "s2", name: "이서연", role: "매니저", assigned: 15, done: 11 },
    { id: "s3", name: "박준호", role: "선임 세무사", assigned: 11, done: 6 },
    { id: "s4", name: "최유진", role: "주임 회계사", assigned: 9, done: 5 },
    { id: "s5", name: "정민석", role: "기장 담당", assigned: 14, done: 8 },
  ],

  // 관리 고객사별 기장/신고 현황
  clients: [
    { id: "c1", name: "(주)한빛테크", type: "법인", manager: "김도현", status: "완료", memo: "7월 부가세 신고 완료" },
    { id: "c2", name: "블루오션 무역", type: "법인", manager: "이서연", status: "진행중", memo: "매입 세금계산서 정리 중" },
    { id: "c3", name: "그린바이오", type: "법인", manager: "박준호", status: "진행중", memo: "원천세 자료 대기" },
    { id: "c4", name: "미래엔지니어링", type: "법인", manager: "최유진", status: "대기", memo: "고객사 자료 미제출" },
    { id: "c5", name: "가온상사", type: "개인", manager: "정민석", status: "완료", memo: "간이지급명세서 제출" },
    { id: "c6", name: "다솜디자인", type: "개인", manager: "이서연", status: "진행중", memo: "경비 증빙 검토" },
    { id: "c7", name: "우성물산", type: "법인", manager: "김도현", status: "보류", memo: "대표 연락 대기 (세무조사 대응)" },
    { id: "c8", name: "청림컨설팅", type: "개인", manager: "정민석", status: "완료", memo: "장부 마감 완료" },
  ],

  // 이번 주 주간 업무
  weeklyTasks: [
    { id: "t1", title: "(주)한빛테크 7월 부가세 확정신고", client: "(주)한빛테크", owner: "김도현", due: "2026-07-25", status: "완료", priority: "높음" },
    { id: "t2", title: "블루오션 무역 매입/매출 대사", client: "블루오션 무역", owner: "이서연", due: "2026-07-28", status: "진행중", priority: "높음" },
    { id: "t3", title: "그린바이오 원천세 신고 준비", client: "그린바이오", owner: "박준호", due: "2026-07-29", status: "진행중", priority: "보통" },
    { id: "t4", title: "미래엔지니어링 기장 자료 요청", client: "미래엔지니어링", owner: "최유진", due: "2026-07-28", status: "대기", priority: "보통" },
    { id: "t5", title: "가온상사 간이지급명세서 제출", client: "가온상사", owner: "정민석", due: "2026-07-30", status: "완료", priority: "높음" },
    { id: "t6", title: "다솜디자인 경비 증빙 검토", client: "다솜디자인", owner: "이서연", due: "2026-07-31", status: "진행중", priority: "낮음" },
    { id: "t7", title: "우성물산 세무조사 대응 자료 정리", client: "우성물산", owner: "김도현", due: "2026-07-31", status: "보류", priority: "높음" },
    { id: "t8", title: "청림컨설팅 상반기 장부 마감", client: "청림컨설팅", owner: "정민석", due: "2026-07-27", status: "완료", priority: "보통" },
    { id: "t9", title: "신규 고객사 상담 (제조업 법인)", client: "-", owner: "이서연", due: "2026-07-30", status: "진행중", priority: "보통" },
    { id: "t10", title: "8월 원천세 신고 일정 사전 점검", client: "전사", owner: "박준호", due: "2026-07-31", status: "대기", priority: "낮음" },
    { id: "t11", title: "법인세 중간예납 대상 고객 리스트업", client: "전사", owner: "최유진", due: "2026-07-29", status: "진행중", priority: "높음" },
    { id: "t12", title: "4대보험 취득/상실 신고 (2건)", client: "다솜디자인", owner: "정민석", due: "2026-07-28", status: "완료", priority: "보통" },
  ],

  // 세무 신고 마감 일정 (기준일 2026-07-27)
  deadlines: [
    { id: "d1", title: "반기 근로소득 간이지급명세서 제출", date: "2026-07-31", tag: "지급명세서", targets: "전 고객사" },
    { id: "d2", title: "일용근로소득 지급명세서 제출", date: "2026-07-31", tag: "지급명세서", targets: "해당 사업장" },
    { id: "d3", title: "8월분 원천세 신고·납부", date: "2026-08-10", tag: "원천세", targets: "전 고객사" },
    { id: "d4", title: "4대보험 보수총액 신고", date: "2026-08-14", tag: "4대보험", targets: "해당 사업장" },
    { id: "d5", title: "법인세 중간예납 신고·납부 (12월 결산법인)", date: "2026-08-31", tag: "법인세", targets: "법인 고객사" },
  ],

  // 공지사항
  notices: [
    { id: "n1", title: "8월 원천세 신고 자료 마감일 안내 (8/5까지 취합)", date: "2026-07-27", important: true },
    { id: "n2", title: "홈택스 전자신고 프로그램 업데이트 완료", date: "2026-07-24", important: false },
    { id: "n3", title: "하계 휴가 일정 취합 (~7/31)", date: "2026-07-22", important: false },
    { id: "n4", title: "신규 고객사 온보딩 체크리스트 v2 배포", date: "2026-07-20", important: false },
  ],

  // 핵심 가치
  coreValues: [
    { id: "정확", label: "정확성", desc: "숫자 하나까지 책임집니다", icon: "◎" },
    { id: "신뢰", label: "신뢰", desc: "고객의 든든한 파트너", icon: "◈" },
    { id: "기한", label: "기한 엄수", desc: "신고 마감을 놓치지 않습니다", icon: "◷" },
    { id: "성장", label: "함께 성장", desc: "고객과 법인이 함께 큽니다", icon: "◇" },
  ],
};

// 셀렉트 옵션
export const OPTIONS = {
  status: ["완료", "진행중", "대기", "보류"],
  priority: ["높음", "보통", "낮음"],
  clientType: ["법인", "개인"],
  deadlineTag: ["원천세", "법인세", "지급명세서", "4대보험", "부가세"],
};

// ------- 파생 통계 계산 -------
export function computeStats(data) {
  const tasks = data.weeklyTasks || [];
  const total = tasks.length;
  const byStatus = tasks.reduce((acc, t) => {
    acc[t.status] = (acc[t.status] || 0) + 1;
    return acc;
  }, {});
  const done = byStatus["완료"] || 0;
  const rate = total ? Math.round((done / total) * 100) : 0;

  const base = new Date((data.firm?.today || "2026-07-27") + "T00:00:00");
  const soon = (data.deadlines || []).filter((d) => {
    const diff = (new Date(d.date + "T00:00:00") - base) / (1000 * 60 * 60 * 24);
    return diff >= 0 && diff <= 7;
  }).length;

  return {
    total,
    done,
    rate,
    byStatus: {
      완료: byStatus["완료"] || 0,
      진행중: byStatus["진행중"] || 0,
      대기: byStatus["대기"] || 0,
      보류: byStatus["보류"] || 0,
    },
    clientsTotal: (data.clients || []).length,
    soon,
    importantNotices: (data.notices || []).filter((n) => n.important).length,
  };
}

export function daysUntil(dateStr, today = "2026-07-27") {
  const base = new Date(today + "T00:00:00");
  const target = new Date(dateStr + "T00:00:00");
  return Math.round((target - base) / (1000 * 60 * 60 * 24));
}
