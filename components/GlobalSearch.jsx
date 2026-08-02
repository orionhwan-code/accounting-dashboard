"use client";

import { useMemo, useState } from "react";
import { Card } from "./ui";
import { useData } from "@/lib/store";

const SEC_TAG = {
  audit: "감사 진행현황", overview: "감사총괄", disclosure: "감사공시결과",
  timesheet: "타임시트", schedule: "스케줄", notices: "공지사항",
};

export default function GlobalSearch() {
  const { data } = useData();
  const [q, setQ] = useState("");

  const index = useMemo(() => {
    const idx = [];
    (data.audit || []).forEach((r) => idx.push({ t: r.name, sec: "audit", extra: `${r.ep || ""} ${r.incharge || ""}` }));
    (data.overview || []).forEach((r) => idx.push({ t: r.name, sec: "overview", extra: r.incharge || "" }));
    (data.disclosure || []).forEach((r) => idx.push({ t: r.name, sec: "disclosure", extra: `${r.ep || ""} ${r.incharge || ""}` }));
    (data.timesheet || []).forEach((r) => idx.push({ t: r.name, sec: "timesheet", extra: "" }));
    (data.schedule || []).forEach((r) => idx.push({ t: r.task, sec: "schedule", extra: r.owner || "" }));
    (data.notices || []).forEach((r) => idx.push({ t: r.title, sec: "notices", extra: "" }));
    return idx;
  }, [data]);

  const query = q.trim();
  const results = useMemo(() => {
    if (!query) return [];
    const seen = new Set();
    const out = [];
    for (const x of index) {
      const t = String(x.t == null ? "" : x.t);
      const ex = String(x.extra == null ? "" : x.extra);
      if (!t) continue;
      if (t.includes(query) || ex.includes(query)) {
        const k = t + "|" + x.sec;
        if (seen.has(k)) continue;
        seen.add(k);
        out.push(x);
        if (out.length >= 30) break;
      }
    }
    return out;
  }, [index, query]);

  const go = (sec) => {
    const el = document.getElementById(sec);
    if (!el) return;
    const bar = document.querySelector(".sticky.top-0");
    const off = (bar ? bar.offsetHeight : 120) + 8;
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - off, behavior: "smooth" });
    setQ("");
  };

  return (
    <Card className="p-4">
      <div className="flex items-center gap-2">
        <span className="text-slate-400 text-lg" aria-hidden>🔍</span>
        <input
          className="ed-input !border-0 !shadow-none !px-1 flex-1 !text-[15px]"
          placeholder="회사명·담당자·일정 통합 검색…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        {q && <button onClick={() => setQ("")} className="text-slate-400 hover:text-slate-600 text-sm px-2">✕</button>}
      </div>
      {query && (
        <div className="mt-3 border-t border-slate-100 pt-2 max-h-72 overflow-y-auto">
          {results.length === 0 ? (
            <p className="text-sm text-slate-400 py-3 text-center">검색 결과가 없습니다.</p>
          ) : (
            results.map((r, i) => (
              <button key={i} onClick={() => go(r.sec)} className="w-full text-left flex items-center justify-between gap-3 px-2 py-2 rounded-lg hover:bg-slate-50">
                <span className="text-sm text-slate-800 truncate">
                  {r.t}
                  {String(r.extra || "").trim() && <span className="text-slate-400"> · {String(r.extra).trim()}</span>}
                </span>
                <span className="text-[11px] text-brand-600 bg-brand-50 px-2 py-0.5 rounded shrink-0">{SEC_TAG[r.sec]}</span>
              </button>
            ))
          )}
        </div>
      )}
    </Card>
  );
}
