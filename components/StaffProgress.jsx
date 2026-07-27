"use client";

import { Card, SectionTitle, ProgressBar } from "./ui";
import { useData } from "@/lib/store";
import { EditableText, EditableNumber, DeleteButton, AddButton } from "./editable";

export default function StaffProgress() {
  const { data, edit, updateItem, addItem, removeItem } = useData();

  return (
    <Card className="p-5">
      <SectionTitle icon="👥" title="담당자별 진행률" desc="배정 대비 완료 업무" />
      <div className="space-y-4">
        {data.staff.map((p) => {
          const rate = p.assigned ? Math.round((p.done / p.assigned) * 100) : 0;
          const color = rate >= 80 ? "bg-emerald-500" : rate >= 50 ? "bg-brand-500" : "bg-amber-500";
          return (
            <div key={p.id}>
              <div className="flex items-center justify-between mb-1.5 gap-2">
                <div className="flex items-center gap-2 flex-1 min-w-0">
                  {edit ? (
                    <>
                      <EditableText value={p.name} edit={edit} onChange={(v) => updateItem("staff", p.id, "name", v)} inputClassName="!w-24" />
                      <EditableText value={p.role} edit={edit} onChange={(v) => updateItem("staff", p.id, "role", v)} inputClassName="!w-28" />
                    </>
                  ) : (
                    <>
                      <span className="text-sm font-semibold text-slate-700">{p.name}</span>
                      <span className="text-xs text-slate-400">{p.role}</span>
                    </>
                  )}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {edit ? (
                    <>
                      <EditableNumber value={p.done} edit={edit} onChange={(v) => updateItem("staff", p.id, "done", v)} />
                      <span className="text-slate-400 text-xs">/</span>
                      <EditableNumber value={p.assigned} edit={edit} onChange={(v) => updateItem("staff", p.id, "assigned", v)} />
                      <DeleteButton onClick={() => removeItem("staff", p.id)} />
                    </>
                  ) : (
                    <span className="text-xs text-slate-500 tabular-nums">
                      {p.done}/{p.assigned}건 · <span className="font-bold text-slate-700">{rate}%</span>
                    </span>
                  )}
                </div>
              </div>
              <ProgressBar value={rate} colorClass={color} />
            </div>
          );
        })}
      </div>
      {edit && (
        <AddButton onClick={() => addItem("staff", { name: "새 담당자", role: "직책", assigned: 0, done: 0 })}>
          + 담당자 추가
        </AddButton>
      )}
    </Card>
  );
}
