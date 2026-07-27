"use client";

import { Card, SectionTitle, StatusBadge } from "./ui";
import { useData } from "@/lib/store";
import { OPTIONS } from "@/lib/data";
import { EditableText, EditableSelect, DeleteButton, AddButton } from "./editable";

export default function Clients() {
  const { data, edit, updateItem, addItem, removeItem } = useData();
  const up = (id, key) => (v) => updateItem("clients", id, key, v);

  return (
    <Card className="p-5">
      <SectionTitle icon="🏢" title="고객사별 기장 현황" desc="관리 중인 고객사 처리 상태" />
      <div className="grid sm:grid-cols-2 gap-3">
        {data.clients.map((c) => (
          <div key={c.id} className="rounded-xl border border-slate-100 p-3.5">
            <div className="flex items-center justify-between mb-1.5 gap-2">
              <div className="flex items-center gap-2 flex-1 min-w-0">
                <span className="text-sm font-bold text-slate-800 min-w-0">
                  <EditableText value={c.name} edit={edit} onChange={up(c.id, "name")} inputClassName="!w-32" />
                </span>
                <EditableSelect
                  value={c.type}
                  edit={edit}
                  options={OPTIONS.clientType}
                  onChange={up(c.id, "type")}
                  renderValue={(v) => <span className="text-[11px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-500">{v}</span>}
                />
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <EditableSelect
                  value={c.status}
                  edit={edit}
                  options={OPTIONS.status}
                  onChange={up(c.id, "status")}
                  renderValue={(v) => <StatusBadge status={v} />}
                />
                {edit && <DeleteButton onClick={() => removeItem("clients", c.id)} />}
              </div>
            </div>
            <p className="text-xs text-slate-400 flex items-center gap-1.5 flex-wrap">
              {edit ? (
                <>
                  <span>담당</span>
                  <EditableText value={c.manager} edit={edit} onChange={up(c.id, "manager")} inputClassName="!w-20 !text-xs" />
                  <EditableText value={c.memo} edit={edit} onChange={up(c.id, "memo")} inputClassName="!text-xs" />
                </>
              ) : (
                <>담당 {c.manager} · {c.memo}</>
              )}
            </p>
          </div>
        ))}
      </div>
      {edit && (
        <AddButton onClick={() => addItem("clients", { name: "새 고객사", type: "법인", manager: "담당자", status: "대기", memo: "메모" })}>
          + 고객사 추가
        </AddButton>
      )}
    </Card>
  );
}
