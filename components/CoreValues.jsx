import { Card, SectionTitle } from "./ui";
import { coreValues } from "@/lib/data";

export default function CoreValues() {
  return (
    <Card className="p-5">
      <SectionTitle icon="🌱" title="핵심 가치" desc="우리 법인이 일하는 방식" />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {coreValues.map((v) => (
          <div
            key={v.key}
            className="rounded-xl bg-gradient-to-br from-brand-50 to-white border border-brand-100/60 p-4 text-center"
          >
            <div className="text-2xl text-brand-500 mb-2" aria-hidden>{v.icon}</div>
            <div className="text-sm font-bold text-slate-800">{v.label}</div>
            <p className="text-xs text-slate-400 mt-1 leading-relaxed">{v.desc}</p>
          </div>
        ))}
      </div>
    </Card>
  );
}
