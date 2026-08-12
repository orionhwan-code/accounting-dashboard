"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { initialData } from "./data";
import { auditEngagements } from "./auditData";
import { scheduleItems } from "./scheduleData";
import { timesheetRows } from "./timesheetData";
import { disclosureRows } from "./disclosureData";
import { overviewRows } from "./overviewData";
import { DEFAULT_NAV_ORDER, NAV_LABELS } from "./nav";

const STORAGE_KEY = "acc-dashboard-v4";
const POLL_MS = 10000;
const SAVE_DEBOUNCE_MS = 1500;
const DataContext = createContext(null);

const SECTION_LABEL = {
  audit: "감사 진행현황", overview: "감사총괄", disclosure: "감사공시결과",
  schedule: "스케줄", timesheet: "타임시트", timelog: "인별 타임시트",
  notices: "공지사항", staff: "담당자", clients: "고객사", deadlines: "세무마감", users: "사용자",
};

const BASE = {
  ...initialData,
  audit: auditEngagements,
  schedule: scheduleItems,
  timesheet: timesheetRows,
  disclosure: disclosureRows,
  overview: overviewRows,
  timelog: [],
  changelog: [], // 변경 이력 {id, ts, user, action, detail, key}
  users: [{ id: "Jaac", name: "관리자", password: "jungang2026", role: "super" }], // 계정 관리
  navOrder: DEFAULT_NAV_ORDER,
};

function normalizeNav(order) {
  const base = Array.isArray(order) && order.length ? order.filter((id) => DEFAULT_NAV_ORDER.includes(id)) : [];
  DEFAULT_NAV_ORDER.forEach((id) => { if (!base.includes(id)) base.push(id); });
  return base;
}

const merge = (d) => ({
  ...BASE,
  ...d,
  firm: { ...BASE.firm, ...(d?.firm || {}) },
  navOrder: normalizeNav(d?.navOrder),
});

export function DataProvider({ children }) {
  const [data, setData] = useState(BASE);
  const [edit, setEdit] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [sync, setSync] = useState("local");
  const [userName, setUserName] = useState("익명");
  const [role, setRole] = useState("");
  const skipSave = useRef(false);
  const lastRemote = useRef(null);
  const editRef = useRef(false);
  const userRef = useRef("익명");
  useEffect(() => { editRef.current = edit; }, [edit]);

  useEffect(() => {
    try {
      const u = window.localStorage.getItem("acc-user"); if (u) { userRef.current = u; setUserName(u); }
      setRole(window.localStorage.getItem("acc-role") || "");
    } catch (e) { /* 무시 */ }
  }, []);
  const setUser = (name) => {
    userRef.current = (name || "익명").trim() || "익명";
    setUserName(userRef.current);
    try { window.localStorage.setItem("acc-user", userRef.current); } catch (e) { /* 무시 */ }
  };

  // ---- 변경 이력 기록 ----
  const labelOf = (d, section, id) => {
    const it = (d[section] || []).find((x) => x.id === id);
    return it ? (it.name || it.title || it.client || it.date || id) : id;
  };
  const appendLog = (d, action, detail, key) => {
    const log = Array.isArray(d.changelog) ? d.changelog.slice() : [];
    const ts = new Date().toISOString();
    const last = log[0];
    if (last && key && last.key === key && Date.parse(ts) - Date.parse(last.ts) < 120000) {
      log[0] = { ...last, ts, detail, user: userRef.current };
    } else {
      log.unshift({ id: "lg" + Date.now(), ts, user: userRef.current, action, detail, key: key || null });
    }
    return log.slice(0, 300);
  };

  // 최초 로드
  useEffect(() => {
    (async () => {
      try {
        const r = await fetch("/api/data", { cache: "no-store" });
        const j = await r.json();
        if (j.ok && j.data) {
          skipSave.current = true; lastRemote.current = j.updatedAt;
          setData(merge(j.data)); setSync("synced"); setLoaded(true); return;
        }
        setSync(j.ok ? "synced" : j.reason === "no-url" ? "local" : "offline");
      } catch (e) { setSync("offline"); }
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) { skipSave.current = true; setData(merge(JSON.parse(raw))); }
      } catch (e) { /* 무시 */ }
      setLoaded(true);
    })();
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch (e) { /* 무시 */ }
    if (skipSave.current) { skipSave.current = false; return; }
    if (sync === "local") return;
    setSync("saving");
    const t = setTimeout(async () => {
      try {
        const r = await fetch("/api/data", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ data }) });
        const j = await r.json();
        if (j.ok) { lastRemote.current = j.updatedAt || lastRemote.current; setSync("synced"); }
        else setSync(j.reason === "no-url" ? "local" : "offline");
      } catch (e) { setSync("offline"); }
    }, SAVE_DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [data, loaded]);

  useEffect(() => {
    const id = setInterval(async () => {
      if (editRef.current) return;
      try {
        const r = await fetch("/api/data", { cache: "no-store" });
        const j = await r.json();
        if (j.ok && j.data && j.updatedAt && j.updatedAt !== lastRemote.current) {
          lastRemote.current = j.updatedAt; skipSave.current = true;
          setData(merge(j.data)); setSync("synced");
        }
      } catch (e) { /* 무시 */ }
    }, POLL_MS);
    return () => clearInterval(id);
  }, []);

  const updateFirm = (key, value) =>
    setData((d) => {
      const next = { ...d, firm: { ...d.firm, [key]: value } };
      next.changelog = appendLog(d, "수정", `법인 정보 · ${key}`, `f|${key}`);
      return next;
    });
  const updateItem = (section, id, key, value) =>
    setData((d) => {
      const next = { ...d, [section]: d[section].map((it) => (it.id === id ? { ...it, [key]: value } : it)) };
      next.changelog = appendLog(d, "수정", `${SECTION_LABEL[section] || section} · ${labelOf(d, section, id)} · ${key}`, `u|${section}|${id}|${key}`);
      return next;
    });
  const updateNested = (section, id, parentKey, childKey, value) =>
    setData((d) => {
      const next = { ...d, [section]: d[section].map((it) => (it.id === id ? { ...it, [parentKey]: { ...it[parentKey], [childKey]: value } } : it)) };
      next.changelog = appendLog(d, "수정", `${SECTION_LABEL[section] || section} · ${labelOf(d, section, id)} · ${childKey}`, `n|${section}|${id}|${childKey}`);
      return next;
    });
  const addItem = (section, template) =>
    setData((d) => {
      const id = section.charAt(0) + Date.now();
      const next = { ...d, [section]: [...d[section], { ...template, id }] };
      next.changelog = appendLog(d, "추가", `${SECTION_LABEL[section] || section} · ${template.name || template.title || template.client || template.date || "새 항목"}`, null);
      return next;
    });
  const removeItem = (section, id) =>
    setData((d) => {
      const nm = labelOf(d, section, id);
      const next = { ...d, [section]: d[section].filter((it) => it.id !== id) };
      next.changelog = appendLog(d, "삭제", `${SECTION_LABEL[section] || section} · ${nm}`, null);
      return next;
    });

  const moveNav = (id, dir) =>
    setData((d) => {
      const arr = [...(d.navOrder || DEFAULT_NAV_ORDER)];
      const i = arr.indexOf(id), j = i + dir;
      if (i < 0 || j < 0 || j >= arr.length) return d;
      [arr[i], arr[j]] = [arr[j], arr[i]];
      const next = { ...d, navOrder: arr };
      next.changelog = appendLog(d, "메뉴이동", `${NAV_LABELS[id] || id}`, null);
      return next;
    });
  const reorderNav = (fromId, toId) =>
    setData((d) => {
      const arr = [...(d.navOrder || DEFAULT_NAV_ORDER)];
      const from = arr.indexOf(fromId), to = arr.indexOf(toId);
      if (from < 0 || to < 0 || from === to) return d;
      arr.splice(from, 1); arr.splice(to, 0, fromId);
      const next = { ...d, navOrder: arr };
      next.changelog = appendLog(d, "메뉴이동", `${NAV_LABELS[fromId] || fromId}`, null);
      return next;
    });

  const clearLog = () => setData((d) => ({ ...d, changelog: [] }));

  // 엑셀에서 가져온 데이터로 해당 섹션들 교체 (한 방향 import)
  const importData = (partial) =>
    setData((d) => {
      const next = { ...d, ...partial };
      const secs = Object.keys(partial).map((k) => SECTION_LABEL[k] || k).join(", ");
      next.changelog = appendLog(d, "가져오기", `엑셀에서 갱신: ${secs}`, null);
      return next;
    });

  const reset = () => {
    setData(BASE);
    try { window.localStorage.removeItem(STORAGE_KEY); } catch (e) { /* 무시 */ }
  };

  return (
    <DataContext.Provider
      value={{ data, edit, setEdit, sync, userName, setUser, role, updateFirm, updateItem, updateNested, addItem, removeItem, moveNav, reorderNav, clearLog, importData, reset, loaded }}
    >
      {children}
    </DataContext.Provider>
  );
}

export function useData() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error("useData must be used within DataProvider");
  return ctx;
}
