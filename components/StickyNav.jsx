"use client";

import { useEffect, useState } from "react";
import { useData } from "@/lib/store";

const SYNC_LABEL = {
  synced: { t: "동기화됨", c: "text-emerald-600 bg-emerald-50" },
  saving: { t: "저장 중…", c: "text-amber-600 bg-amber-50" },
  offline: { t: "오프라인", c: "text-rose-600 bg-rose-50" },
  local: { t: "브라우저 저장", c: "text-slate-500 bg-slate-100" },
};

const ITEMS = [
  { id: "notices", label: "공지사항" },
  { id: "summary", label: "요약 대시보드" },
  { id: "audit", label: "감사 진행현황" },
  { id: "overview", label: "감사총괄" },
  { id: "disclosure", label: "감사공시결과" },
  { id: "schedule", label: "스케줄" },
  { id: "timesheet", label: "타임시트" },
  { id: "person", label: "인별시트" },
];

const NAV_OFFSET = 60; // sticky 바 높이 보정

export default function StickyNav() {
  const { sync } = useData();
  const [active, setActive] = useState("notices");

  useEffect(() => {
    const sections = ITEMS.map((i) => document.getElementById(i.id)).filter(Boolean);
    if (sections.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: `-${NAV_OFFSET}px 0px -55% 0px`, threshold: 0 }
    );
    sections.forEach((s) => observer.observe(s));
    return () => observer.disconnect();
  }, []);

  const go = (id) => (e) => {
    e.preventDefault();
    const el = document.getElementById(id);
    if (!el) return;
    const y = el.getBoundingClientRect().top + window.scrollY - NAV_OFFSET + 4;
    window.scrollTo({ top: y, behavior: "smooth" });
    setActive(id);
  };

  const logout = () => {
    try {
      window.localStorage.removeItem("acc-auth");
    } catch (e) {
      /* 무시 */
    }
    window.location.reload();
  };

  return (
    <div className="sticky top-0 z-40 bg-white/90 backdrop-blur border-b border-slate-200">
      <div className="max-w-6xl mx-auto px-5 sm:px-8 flex items-center gap-2">
        <nav className="flex gap-1 overflow-x-auto py-2.5 no-scrollbar flex-1">
          {ITEMS.map((it) => (
            <a
              key={it.id}
              href={`#${it.id}`}
              onClick={go(it.id)}
              className={`px-3.5 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap transition ${
                active === it.id ? "bg-brand-500 text-white" : "text-slate-500 hover:bg-slate-100"
              }`}
            >
              {it.label}
            </a>
          ))}
        </nav>
        <span
          className={`shrink-0 hidden sm:inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-1 rounded-md ${(SYNC_LABEL[sync] || SYNC_LABEL.local).c}`}
          title="여러 기기·사용자 간 데이터 동기화 상태"
        >
          ● {(SYNC_LABEL[sync] || SYNC_LABEL.local).t}
        </span>
        <button
          onClick={logout}
          className="shrink-0 text-xs text-slate-400 hover:text-slate-600 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 whitespace-nowrap"
        >
          로그아웃
        </button>
      </div>
    </div>
  );
}
