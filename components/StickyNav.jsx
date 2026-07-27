"use client";

import { useEffect, useState } from "react";

const ITEMS = [
  { id: "summary", label: "요약 대시보드" },
  { id: "weekly", label: "주간 업무" },
  { id: "clients", label: "고객사 현황" },
  { id: "deadlines", label: "세무 마감" },
  { id: "notices", label: "공지사항" },
];

const NAV_OFFSET = 60; // sticky 바 높이 보정

export default function StickyNav() {
  const [active, setActive] = useState("summary");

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

  return (
    <div className="sticky top-0 z-40 bg-white/90 backdrop-blur border-b border-slate-200">
      <div className="max-w-6xl mx-auto px-5 sm:px-8">
        <nav className="flex gap-1 overflow-x-auto py-2.5 no-scrollbar">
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
      </div>
    </div>
  );
}
