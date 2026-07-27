"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { initialData } from "./data";

const STORAGE_KEY = "acc-dashboard-v1";
const DataContext = createContext(null);

export function DataProvider({ children }) {
  const [data, setData] = useState(initialData);
  const [edit, setEdit] = useState(false);
  const [loaded, setLoaded] = useState(false);

  // 최초 로드 시 브라우저 저장값 불러오기
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        // 기본 구조와 병합 (누락 키 보호)
        setData({ ...initialData, ...parsed, firm: { ...initialData.firm, ...(parsed.firm || {}) } });
      }
    } catch (e) {
      /* 저장값이 손상된 경우 초기값 유지 */
    }
    setLoaded(true);
  }, []);

  // 변경될 때마다 브라우저에 저장
  useEffect(() => {
    if (!loaded) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (e) {
      /* 저장 실패 무시 */
    }
  }, [data, loaded]);

  const updateFirm = (key, value) =>
    setData((d) => ({ ...d, firm: { ...d.firm, [key]: value } }));

  const updateItem = (section, id, key, value) =>
    setData((d) => ({
      ...d,
      [section]: d[section].map((it) => (it.id === id ? { ...it, [key]: value } : it)),
    }));

  const addItem = (section, template) =>
    setData((d) => ({
      ...d,
      [section]: [...d[section], { ...template, id: section.charAt(0) + Date.now() }],
    }));

  const removeItem = (section, id) =>
    setData((d) => ({ ...d, [section]: d[section].filter((it) => it.id !== id) }));

  const reset = () => {
    setData(initialData);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch (e) {
      /* 무시 */
    }
  };

  return (
    <DataContext.Provider
      value={{ data, edit, setEdit, updateFirm, updateItem, addItem, removeItem, reset, loaded }}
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
