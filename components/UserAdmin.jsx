"use client";

import { useState } from "react";
import { Card, SectionTitle } from "./ui";
import { useData } from "@/lib/store";
import { EditableText, EditableSelect, DeleteButton, AddButton } from "./editable";

const ROLE_OPTS = ["super", "user"];
const ROLE_LABEL = { super: "관리자", user: "일반" };

export default function UserAdmin() {
  const { data, edit, updateItem, addItem, removeItem, role } = useData();
  const users = data.users || [];
  const [show, setShow] = useState(false); // 비밀번호 표시 여부
  const up = (id, key) => (v) => updateItem("users", id, key, v);
  const isAdmin = role === "super" || role === "admin";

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
