"use client";

// 편집 모드에서 값을 인라인으로 수정하는 입력 프리미티브들

export function EditableText({ value, onChange, edit, className = "", inputClassName = "", multiline = false, placeholder }) {
  if (!edit) {
    return <span className={className}>{value}</span>;
  }
  if (multiline) {
    return (
      <textarea
        className={`ed-input ${inputClassName}`}
        rows={2}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
    );
  }
  return (
    <input
      className={`ed-input ${inputClassName}`}
      value={value}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

export function EditableNumber({ value, onChange, edit, className = "" }) {
  if (!edit) return <span className={className}>{value}</span>;
  return (
    <input
      type="number"
      min="0"
      className={`ed-input ed-num ${className}`}
      value={value}
      onChange={(e) => {
        const n = parseInt(e.target.value, 10);
        onChange(Number.isNaN(n) ? 0 : n);
      }}
    />
  );
}

export function EditableSelect({ value, onChange, edit, options, renderValue }) {
  if (!edit) return renderValue ? renderValue(value) : <span>{value}</span>;
  return (
    <select className="ed-input ed-select" value={value} onChange={(e) => onChange(e.target.value)}>
      {options.map((o) => (
        <option key={o} value={o}>
          {o}
        </option>
      ))}
    </select>
  );
}

// 행 삭제 버튼 (편집 모드에서만)
export function DeleteButton({ onClick, label = "삭제" }) {
  return (
    <button type="button" className="ed-del" onClick={onClick} aria-label={label} title={label}>
      ×
    </button>
  );
}

// 행 추가 버튼 (편집 모드에서만)
export function AddButton({ onClick, children = "+ 항목 추가" }) {
  return (
    <button type="button" className="ed-add" onClick={onClick}>
      {children}
    </button>
  );
}
