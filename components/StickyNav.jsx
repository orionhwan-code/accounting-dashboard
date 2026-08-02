"use client";

import { useEffect, useRef, useState } from "react";
import { useData } from "@/lib/store";
import { NAV_LABELS, DEFAULT_NAV_ORDER } from "@/lib/nav";

const SYNC_LABEL = {
  synced: { t: "동기화됨", c: "text-emerald-600 bg-emerald-50" },
  saving: { t: "저장 중…", c: "text-amber-600 bg-amber-50" },
  offline: { t: "오프라인", c: "text-rose-600 bg-rose-50" },
  local: { t: "브라우저 저장", c: "text-slate-500 bg-slate-100" },
};

export default function StickyNav() {
  const { data, edit, sync, moveNav, reorderNav, role } = useData();
  const isAdmin = role === "super" || role === "admin";
  let order = data.navOrder && data.navOrder.length ? data.navOrder : DEFAULT_NAV_ORDER;
  if (!isAdmin) order = order.filter((id) => id !== "users");
  const [active, setActive] = useState(order[0]);
  const [dragId, setDragId] = useState(null);
  const [overId, setOverId] = useState(null);
  const barRef = useRef(null);
  const [barH, setBarH] = useState(64);

  // 메뉴바(2줄일 수 있음) 실제 높이 측정 → 스크롤 보정에 사용
  useEffect(() => {
    const measure = () => setBarH(barRef.current ? barRef.current.offsetHeight : 64);
    measure();
    window.addEventListener("resize", measure);
    const t = setTimeout(measure, 300);
    return () => { window.removeEventListener("resize", measure); clearTimeout(t); };
  }, [order.join(","), edit]);

  useEffect(() => {
    const sections = order.map((id) => document.getElementById(id)).filter(Boolean);
    if (!sections.length) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const vis = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (vis[0]) setActive(vis[0].target.id);
      },
      { rootMargin: `-${barH + 4}px 0px -55% 0px`, threshold: 0 }
    );
    sections.forEach((s) => observer.observe(s));
    return () => observer.disconnect();
  }, [order.join(","), barH]);

  const go = (id) => (e) => {
    e.preventDefault();
    const el = document.getElementById(id);
    if (!el) return;
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - barH - 6, behavior: "smooth" });
    setActive(id);
  };

  const logout = () => {
    try { window.localStorage.removeItem("acc-auth"); } catch (e) { /* 무시 */ }
    window.location.reload();
  };

  const s = SYNC_LABEL[sync] || SYNC_LABEL.local;

  return (
    <div ref={barRef} className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
      <div className="max-w-6xl mx-auto px-5 sm:px-8 flex items-start gap-2 py-2">
        <nav className="flex gap-1.5 flex-1 flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap sm:overflow-visible">
          {order.map((id) => {
            const label = NAV_LABELS[id] || id;
            if (edit) {
              const isOver = overId === id && dragId && dragId !== id;
              return (
                <span
                  key={id}
                  draggable
                  onDragStart={(e) => { setDragId(id); e.dataTransfer.effectAllowed = "move"; }}
                  onDragEnd={() => { setDragId(null); setOverId(null); }}
                  onDragOver={(e) => { e.preventDefault(); if (overId !== id) setOverId(id); }}
                  onDrop={(e) => { e.preventDefault(); if (dragId && dragId !== id) reorderNav(dragId, id); setDragId(null); setOverId(null); }}
                  className={`inline-flex items-center rounded-lg border bg-white overflow-hidden cursor-grab active:cursor-grabbing shrink-0 ${isOver ? "border-brand-500 ring-2 ring-brand-200" : "border-slate-200"} ${dragId === id ? "opacity-40" : ""}`}
                  title="드래그해서 원하는 위치로 옮기세요"
                >
                  <button onClick={() => moveNav(id, -1)} className="px-1.5 py-1 text-slate-400 hover:bg-slate-100 hover:text-brand-500" title="왼쪽으로">◀</button>
                  <button onClick={go(id)} className="px-2 py-1 text-xs font-medium text-slate-600 whitespace-nowrap select-none cursor-pointer hover:text-brand-600" title="이 섹션으로 이동">⠿ {label}</button>
                  <button onClick={() => moveNav(id, 1)} className="px-1.5 py-1 text-slate-400 hover:bg-slate-100 hover:text-brand-500" title="오른쪽으로">▶</button>
                </span>
              );
            }
            return (
              <a
                key={id}
                href={`#${id}`}
                onClick={go(id)}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap transition shrink-0 ${
                  active === id ? "bg-brand-500 text-white" : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                {label}
              </a>
            );
          })}
        </nav>
        <div className="flex items-center gap-2 shrink-0 mt-0.5">
          <span className={`hidden sm:inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-1 rounded-md ${s.c}`} title="데이터 동기화 상태">
            ● {s.t}
          </span>
          <button onClick={logout} className="text-xs text-slate-400 hover:text-slate-600 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 whitespace-nowrap">
            로그아웃
          </button>
        </div>
      </div>
      {edit && <div className="max-w-6xl mx-auto px-5 sm:px-8 pb-2 text-[11px] text-slate-400">메뉴를 <b>드래그</b>하거나 ◀ ▶ 로 순서를 바꿀 수 있어요 · 라벨을 누르면 해당 화면으로 이동 (자동 저장)</div>}
    </div>
  );
}
