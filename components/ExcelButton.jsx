"use client";

export default function ExcelButton({ onClick, label = "엑셀 다운로드" }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 whitespace-nowrap"
      title="현재 메뉴 데이터를 엑셀 파일로 저장"
    >
      <span aria-hidden>⬇</span> {label}
    </button>
  );
}
