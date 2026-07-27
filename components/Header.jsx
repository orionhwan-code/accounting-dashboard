"use client";

import { useData } from "@/lib/store";
import { EditableText } from "./editable";

export default function Header() {
  const { data, edit, updateFirm } = useData();
  const { firm } = data;

  return (
    <header className="bg-gradient-to-r from-brand-700 to-brand-500 text-white">
      <div className="max-w-6xl mx-auto px-5 sm:px-8 py-6">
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
            <div className="text-sm font-semibold">
              <EditableText
                value={firm.dateLabel}
                onChange={(v) => updateFirm("dateLabel", v)}
                edit={edit}
                inputClassName="!text-slate-900 !w-44"
              />
            </div>
          </div>
        </div>

        <nav className="mt-5 flex flex-wrap gap-1.5">
          {["요약 대시보드", "주간 업무", "고객사 현황", "세무 마감", "공지사항"].map((m, i) => (
            <span
              key={m}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition ${
                i === 0 ? "bg-white text-brand-700" : "bg-white/10 text-white/85"
              }`}
            >
              {m}
            </span>
          ))}
        </nav>
      </div>
    </header>
  );
}
