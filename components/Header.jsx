"use client";

import { useEffect, useState } from "react";
import { useData } from "@/lib/store";
import { EditableText } from "./editable";

const WD = ["일", "월", "화", "수", "목", "금", "토"];

export default function Header() {
  const { data, edit, updateFirm } = useData();
  const { firm } = data;

  // 오른쪽 상단 날짜: 실제 오늘 날짜로 자동 표시
  const [today, setToday] = useState(firm.dateLabel || "");
  useEffect(() => {
    const tick = () => {
      const d = new Date();
      setToday(`${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일 (${WD[d.getDay()]})`);
    };
    tick();
    const id = setInterval(tick, 60000); // 자정 넘어가면 자동 갱신
    return () => clearInterval(id);
  }, []);

  return (
    <header className="bg-gradient-to-r from-brand-700 to-brand-500 text-white">
      <div className="max-w-6xl mx-auto px-5 sm:px-8 py-4 sm:py-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-white/15 backdrop-blur flex items-center justify-center text-xl font-black shrink-0">
              {firm.name.slice(0, 2)}
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-bold tracking-tight flex flex-wrap items-center gap-1.5">
                {edit ? (
                  <>
                    <EditableText
                      value={firm.name}
                      onChange={(v) => updateFirm("name", v)}
                      edit={edit}
                      inputClassName="!text-slate-900 !w-44"
                    />
                    <span>·</span>
                    <EditableText
                      value={firm.team}
                      onChange={(v) => updateFirm("team", v)}
                      edit={edit}
                      inputClassName="!text-slate-900 !w-36"
                    />
                  </>
                ) : (
                  <span>
                    {firm.name} · {firm.team}
                  </span>
                )}
              </h1>
              <p className="text-white/70 text-xs sm:text-sm mt-1">
                <EditableText
                  value={firm.weekLabel}
                  onChange={(v) => updateFirm("weekLabel", v)}
                  edit={edit}
                  inputClassName="!text-slate-900 !w-64"
                />
              </p>
            </div>
          </div>
          <div className="text-right">
            <div className="text-xs text-white/60">오늘</div>
            <div className="text-sm font-semibold tabular-nums">{today}</div>
          </div>
        </div>
      </div>
    </header>
  );
}
