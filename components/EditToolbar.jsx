"use client";

import { useData } from "@/lib/store";

export default function EditToolbar() {
  const { edit, setEdit, reset, userName, setUser } = useData();

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end gap-2">
      {edit && (
        <div className="flex items-center gap-2 flex-wrap justify-end">
          <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-lg px-2 py-1 shadow-sm">
            <span className="text-[11px] text-slate-400">편집자</span>
            <input
              className="text-xs font-semibold text-slate-700 w-20 outline-none"
              value={userName === "익명" ? "" : userName}
              placeholder="이름 입력"
              onChange={(e) => setUser(e.target.value)}
            />
          </div>
          <span className="text-xs bg-slate-900/85 text-white px-3 py-1.5 rounded-lg shadow">
            💾 변경 이력에 기록됩니다
          </span>
          <button
            type="button"
            onClick={() => {
              if (window.confirm("모든 내용을 처음 상태로 되돌릴까요? 저장한 수정 내용이 사라집니다.")) {
                reset();
              }
            }}
            className="text-xs bg-white text-rose-600 border border-rose-200 px-3 py-1.5 rounded-lg shadow-sm hover:bg-rose-50 font-semibold"
          >
            초기화
          </button>
        </div>
      )}
      <button
        type="button"
        onClick={() => setEdit(!edit)}
        className={`px-5 py-2.5 rounded-full shadow-lg font-bold text-sm transition ${
          edit
            ? "bg-emerald-500 text-white hover:bg-emerald-600"
            : "bg-brand-500 text-white hover:bg-brand-600"
        }`}
      >
        {edit ? "✓ 편집 완료" : "✏️ 편집하기"}
      </button>
    </div>
  );
}
