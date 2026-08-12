"use client";

import { useRef, useState } from "react";
import { Card, SectionTitle } from "./ui";
import { useData } from "@/lib/store";
import { EditableText, EditableSelect, DeleteButton, AddButton } from "./editable";
import { parseWorkbook } from "@/lib/importExcel";

const ROLE_OPTS = ["super", "user"];
const ROLE_LABEL = { super: "관리자", user: "일반" };

export default function UserAdmin() {
  const { data, edit, updateItem, addItem, removeItem, role, importData } = useData();
  const users = data.users || [];
  const [show, setShow] = useState(false); // 비밀번호 표시 여부
  const up = (id, key) => (v) => updateItem("users", id, key, v);
  const isAdmin = role === "super" || role === "admin";

  const fileRef = useRef(null);
  const [importMsg, setImportMsg] = useState("");
  const onFile = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setImportMsg("파일 읽는 중…");
    try {
      const buf = await f.arrayBuffer();
      const { data: parsed, counts } = parseWorkbook(buf);
      const keys = Object.keys(parsed);
      if (!keys.length) { setImportMsg("⚠️ 인식할 수 있는 시트(인차지배정안·감사총괄·스케줄 등)를 찾지 못했습니다."); return; }
      const summary = `감사 ${counts.audit || 0} · 감사총괄 ${counts.overview || 0} · 공시 ${counts.disclosure || 0} · 타임시트 ${counts.timesheet || 0} · 일정 ${counts.schedule || 0}건`;
      if (!window.confirm(`이 엑셀 내용으로 대시보드를 덮어씁니다.\n\n${summary}\n\n(공지·인별 입력·변경이력·계정은 유지됩니다.)\n계속할까요?`)) { setImportMsg(""); return; }
      importData(parsed);
      setImportMsg(`✅ 가져오기 완료 — ${summary}`);
    } catch (err) {
      setImportMsg("⚠️ 파일을 읽지 못했습니다. .xlsx 원본인지 확인해 주세요.");
    }
  };

  if (!isAdmin) {
    return (
      <Card className="p-5">
        <SectionTitle icon="👤" title="사용자 관리" desc="관리자 전용" />
        <p className="text-sm text-slate-400">이 메뉴는 관리자만 볼 수 있습니다.</p>
      </Card>
    );
  }

  return (
    <Card className="p-5">
      <SectionTitle
        icon="👤"
        title="사용자 관리"
        desc="계정(아이디·비밀번호·권한) 발급 및 관리 · 관리자 전용"
        right={
          <button onClick={() => setShow((s) => !s)} className="text-xs px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200">
            {show ? "비밀번호 숨기기" : "비밀번호 보기"}
          </button>
        }
      />

      {/* 엑셀에서 가져오기 (한 방향) */}
      <div className="mb-5 rounded-xl border border-dashed border-brand-200 bg-brand-50/40 p-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <div className="text-sm font-bold text-slate-800">📥 엑셀에서 가져오기</div>
            <div className="text-xs text-slate-500 mt-0.5">원본 스케줄 엑셀(.xlsx)을 올리면 감사·감사총괄·공시·타임시트·일정을 갱신합니다 (엑셀 → 대시보드, 한 방향).</div>
          </div>
          <div className="flex items-center gap-2">
            <input ref={fileRef} type="file" accept=".xlsx" className="hidden" onChange={onFile} />
            <button onClick={() => fileRef.current?.click()} className="px-3.5 py-2 rounded-lg text-sm font-semibold bg-brand-500 text-white hover:bg-brand-600 whitespace-nowrap">
              엑셀 파일 선택
            </button>
          </div>
        </div>
        {importMsg && <div className="text-xs mt-2 text-slate-600">{importMsg}</div>}
      </div>

      <div className="overflow-x-auto -mx-1">
        <table className="w-full text-sm" style={{ minWidth: 560 }}>
          <thead>
            <tr className="text-left text-xs text-slate-400 border-b border-slate-100">
              <th className="font-medium py-2 px-2">이름</th>
              <th className="font-medium py-2 px-2">아이디</th>
              <th className="font-medium py-2 px-2">비밀번호</th>
              <th className="font-medium py-2 px-2 whitespace-nowrap">권한</th>
              {edit && <th className="py-2 px-2"></th>}
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className="border-b border-slate-50 hover:bg-slate-50/70">
                <td className="py-2 px-2 font-semibold text-slate-800">
                  <EditableText value={u.name} edit={edit} onChange={up(u.id, "name")} inputClassName="!w-24" />
                </td>
                <td className="py-2 px-2 text-slate-600">
                  <EditableText value={u.id} edit={edit} onChange={up(u.id, "id")} inputClassName="!w-24" />
                </td>
                <td className="py-2 px-2 text-slate-600 font-mono">
                  {edit ? (
                    <EditableText value={u.password} edit={edit} onChange={up(u.id, "password")} inputClassName="!w-28" />
                  ) : show ? (
                    u.password
                  ) : (
                    "••••••"
                  )}
                </td>
                <td className="py-2 px-2 whitespace-nowrap">
                  <EditableSelect
                    value={u.role || "user"}
                    edit={edit}
                    options={ROLE_OPTS}
                    onChange={up(u.id, "role")}
                    renderValue={(v) => (
                      <span className={`text-[11px] font-semibold px-2 py-0.5 rounded ${v === "super" || v === "admin" ? "bg-brand-50 text-brand-700" : "bg-slate-100 text-slate-500"}`}>
                        {ROLE_LABEL[v] || v}
                      </span>
                    )}
                  />
                </td>
                {edit && (
                  <td className="py-2 px-2">
                    {users.length > 1 && <DeleteButton onClick={() => removeItem("users", u.id)} />}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {edit && (
        <AddButton onClick={() => addItem("users", { name: "새 사용자", id: "user" + (users.length + 1), password: "1234", role: "user" })}>
          + 사용자 추가
        </AddButton>
      )}
      <p className="text-xs text-slate-400 mt-4">
        추가한 계정은 즉시 저장되어 다른 기기에서도 로그인됩니다. ⚠️ 백엔드가 없어 비밀번호가 시트에 저장되므로, 민감한 용도라면 실제 로그인 서버 도입을 권합니다.
      </p>
    </Card>
  );
}
