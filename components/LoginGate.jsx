"use client";

import { useEffect, useState } from "react";

// ⚠️ 아이디/비밀번호는 여기서 바꾸세요. (백엔드가 없어 코드에 저장되므로 완벽한 보안은 아닙니다)
const APP_ID = "Jaac";
const APP_PASSWORD = "jungang2026";
const AUTH_KEY = "acc-auth";
const SAVED_ID_KEY = "acc-saved-id";

export default function LoginGate({ children }) {
  const [ready, setReady] = useState(false);
  const [authed, setAuthed] = useState(false);
  const [id, setId] = useState("");
  const [pw, setPw] = useState("");
  const [save, setSave] = useState(true);
  const [err, setErr] = useState("");

  useEffect(() => {
    try {
      if (window.localStorage.getItem(AUTH_KEY) === "ok") setAuthed(true);
      const savedId = window.localStorage.getItem(SAVED_ID_KEY);
      if (savedId) setId(savedId);
    } catch (e) {
      /* 무시 */
    }
    setReady(true);
  }, []);

  const submit = (e) => {
    e.preventDefault();
    if (id.trim() === APP_ID && pw === APP_PASSWORD) {
      setAuthed(true);
      setErr("");
      try {
        window.localStorage.setItem(AUTH_KEY, "ok");
        if (save && id) window.localStorage.setItem(SAVED_ID_KEY, id);
        else window.localStorage.removeItem(SAVED_ID_KEY);
      } catch (e) {
        /* 무시 */
      }
    } else {
      setErr("아이디 또는 비밀번호가 올바르지 않습니다.");
    }
  };

  if (!ready) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f5f7fb]">
        <div className="text-slate-300 text-sm">불러오는 중…</div>
      </div>
    );
  }

  if (authed) return children;

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-brand-700 to-brand-500 px-5">
      <div className="w-full max-w-sm">
        <div className="text-center mb-6 text-white">
          <div className="w-14 h-14 rounded-2xl bg-white/15 backdrop-blur flex items-center justify-center text-2xl font-black mx-auto mb-3">
            중앙
          </div>
          <h1 className="text-xl font-bold">중앙 회계법인 · 업무관리 보드</h1>
          <p className="text-white/70 text-sm mt-1">로그인 후 이용하실 수 있습니다.</p>
        </div>

        <form onSubmit={submit} className="bg-white rounded-2xl shadow-xl p-6">
          <label className="block text-xs font-semibold text-slate-500 mb-1">사번 / 아이디</label>
          <input
            className="ed-input mb-3 !py-2.5"
            placeholder="Employee ID"
            value={id}
            onChange={(e) => setId(e.target.value)}
          />

          <label className="block text-xs font-semibold text-slate-500 mb-1">비밀번호</label>
          <input
            type="password"
            className="ed-input !py-2.5"
            placeholder="Password"
            value={pw}
            onChange={(e) => setPw(e.target.value)}
          />

          {err && <p className="text-rose-600 text-xs mt-2">{err}</p>}

          <label className="flex items-center gap-2 mt-3 text-sm text-slate-500 select-none">
            <input type="checkbox" checked={save} onChange={(e) => setSave(e.target.checked)} className="accent-brand-500" />
            아이디 저장
          </label>

          <button
            type="submit"
            className="w-full mt-4 bg-brand-500 hover:bg-brand-600 text-white font-bold py-2.5 rounded-xl transition"
          >
            로그인
          </button>

          <p className="text-center text-xs text-slate-400 mt-4">
            비밀번호는 관리자에게 문의하세요.
          </p>
        </form>
      </div>
    </div>
  );
}
