"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { initialData } from "./data";
import { auditEngagements } from "./auditData";
import { scheduleItems } from "./scheduleData";
import { timesheetRows } from "./timesheetData";
import { disclosureRows } from "./disclosureData";
import { overviewRows } from "./overviewData";
import { DEFAULT_NAV_ORDER } from "./nav";

const STORAGE_KEY = "acc-dashboard-v4";
const POLL_MS = 10000; // 약 10초 간격으로 다른 사람 변경 반영
const SAVE_DEBOUNCE_MS = 1500;
const DataContext = createContext(null);

const BASE = {
  ...initialData,
  audit: auditEngagements,
  schedule: scheduleItems,
  timesheet: timesheetRows,
  disclosure: disclosureRows,
  overview: overviewRows,
  timelog: [], // 인별 날짜별 타임시트 항목 {id, person, date, client, work, hours}
  navOrder: DEFAULT_NAV_ORDER,
};

// 저장된 navOrder에 기본 항목이 빠졌으면 뒤에 채워 넣음(신규 메뉴 보호)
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
  const [sync, setSync] = useState("local"); // local | synced | saving | offline
  const skipSave = useRef(false);
  const lastRemote = useRef(null);
  const editRef = useRef(false);
  useEffect(() => { editRef.current = edit; }, [edit]);

  // 최초 로드: 구글 시트 → 실패 시 브라우저 저장 → 기본값
  useEffect(() => {
    (async () => {
      try {
        const r = await fetch("/api/data", { cache: "no-store" });
        const j = await r.json();
        if (j.ok && j.data) {
          skipSave.current = true;
          lastRemote.current = j.updatedAt;
          setData(merge(j.data));
          setSync("synced");
          setLoaded(true);
          return;
        }
        setSync(j.ok ? "synced" : j.reason === "no-url" ? "local" : "offline");
      } catch (e) {
        setSync("offline");
      }
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) { skipSave.current = true; setData(merge(JSON.parse(raw))); }
      } catch (e) { /* 무시 */ }
      setLoaded(true);
    })();
  }, []);

  // 변경 저장: 로컬 즉시 + 원격 디바운스
  useEffect(() => {
    if (!loaded) return;
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch (e) { /* 무시 */ }
    if (skipSave.current) { skipSave.current = false; return; }
    if (sync === "local") return; // 시트 미연결 상태면 원격 저장 시도 안 함
    setSync("saving");
    const t = setTimeout(async () => {
      try {
        const r = await fetch("/api/data", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ data }),
        });
        const j = await r.json();
        if (j.ok) { lastRemote.current = j.updatedAt || lastRemote.current; setSync("synced"); }
        else setSync(j.reason === "no-url" ? "local" : "offline");
      } catch (e) { setSync("offline"); }
    }, SAVE_DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [data, loaded]);

  // 다른 사람 변경 가져오기(편집 중이 아닐 때만)
  useEffect(() => {
    const id = setInterval(async () => {
      if (editRef.current) return;
      try {
        const r = await fetch("/api/data", { cache: "no-store" });
        const j = await r.json();
        if (j.ok && j.data && j.updatedAt && j.updatedAt !== lastRemote.current) {
          lastRemote.current = j.updatedAt;
          skipSave.current = true;
          setData(merge(j.data));
          setSync("synced");
        }
      } catch (e) { /* 무시 */ }
    }, POLL_MS);
    return () => clearInterval(id);
  }, []);

  const updateFirm = (key, value) => setData((d) => ({ ...d, firm: { ...d.firm, [key]: value } }));
  const updateItem = (section, id, key, value) =>
    setData((d) => ({ ...d, [section]: d[section].map((it) => (it.id === id ? { ...it, [key]: value } : it)) }));
  const updateNested = (section, id, parentKey, childKey, value) =>
    setData((d) => ({
      ...d,
      [section]: d[section].map((it) =>
        it.id === id ? { ...it, [parentKey]: { ...it[parentKey], [childKey]: value } } : it
      ),
    }));
  const addItem = (section, template) =>
    setData((d) => ({ ...d, [section]: [...d[section], { ...template, id: section.charAt(0) + Date.now() }] }));
  const removeItem = (section, id) =>
    setData((d) => ({ ...d, [section]: d[section].filter((it) => it.id !== id) }));

  // 메뉴 순서 이동 (dir: -1 왼쪽, +1 오른쪽)
  const moveNav = (id, dir) =>
    setData((d) => {
      const arr = [...(d.navOrder || DEFAULT_NAV_ORDER)];
      const i = arr.indexOf(id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= arr.length) return d;
      [arr[i], arr[j]] = [arr[j], arr[i]];
      return { ...d, navOrder: arr };
    });

  // 드래그로 fromId 를 toId 위치로 이동
  const reorderNav = (fromId, toId) =>
    setData((d) => {
      const arr = [...(d.navOrder || DEFAULT_NAV_ORDER)];
      const from = arr.indexOf(fromId);
      const to = arr.indexOf(toId);
      if (from < 0 || to < 0 || from === to) return d;
      arr.splice(from, 1);
      arr.splice(to, 0, fromId);
      return { ...d, navOrder: arr };
    });
  const reset = () => {
    setData(BASE);
    try { window.localStorage.removeItem(STORAGE_KEY); } catch (e) { /* 무시 */ }
  };

  return (
    <DataContext.Provider
      value={{ data, edit, setEdit, sync, updateFirm, updateItem, updateNested, addItem, removeItem, moveNav, reorderNav, reset, loaded }}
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
