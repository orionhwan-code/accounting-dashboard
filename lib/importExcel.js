import * as XLSX from "xlsx";

// 업로드한 "2026 스케줄" 엑셀(16개 시트)을 대시보드 데이터로 변환 (엑셀 → 대시보드 한 방향)
// 반환: { audit, overview, disclosure, timesheet, schedule }  (없는 시트는 생략)

const TS_PERSONS = ["EQCR", "박권종", "고병현", "김대환", "연준호", "Staff1", "Staff2"];
const TS_COL = { EQCR: 5, 박권종: 6, 고병현: 7, 김대환: 8, 연준호: 9, Staff1: 10, Staff2: 11 }; // 0-index
const STAGES = ["감사계획", "중간감사", "현금실사", "재고실사", "금융조회", "채권채무조회", "기말감사"];
const SKIP_NAMES = new Set(["회사명", "합계", "소계", "계", "총계", ""]);

function cell(ws, r, c) {
  const a = XLSX.utils.encode_cell({ r, c });
  const cc = ws[a];
  return cc == null ? null : cc.v;
}
function str(v) { return v == null ? "" : String(v).trim(); }
function numv(v) { return typeof v === "number" ? v : 0; }
function fdate(v) {
  if (v == null || v === "") return "";
  if (v instanceof Date) {
    const p = (n) => String(n).padStart(2, "0");
    return `${v.getFullYear()}-${p(v.getMonth() + 1)}-${p(v.getDate())}`;
  }
  return String(v).slice(0, 10);
}
function dims(ws) {
  const ref = ws["!ref"];
  if (!ref) return { maxR: 0, maxC: 0 };
  const r = XLSX.utils.decode_range(ref);
  return { maxR: r.e.r, maxC: r.e.c };
}

export function parseWorkbook(arrayBuffer) {
  const wb = XLSX.read(arrayBuffer, { type: "array", cellDates: true });
  const S = wb.Sheets;
  const out = {};
  const counts = {};

  // ---- 인차지배정안 → audit ----
  if (S["인차지배정안"]) {
    const ws = S["인차지배정안"]; const { maxR } = dims(ws);
    const rows = [];
    for (let r = 4; r <= maxR; r++) { // python row5 = idx4
      const name = cell(ws, r, 1);
      if (name == null) {
        if (cell(ws, r + 1, 1) == null) break;
        continue;
      }
      const nm = str(name);
      if (nm === "회사명" || nm === "") continue;
      rows.push({
        id: rows.length + 1,
        name: nm,
        bizNo: str(cell(ws, r, 4)),
        corpNo: str(cell(ws, r, 3)),
        cont: str(cell(ws, r, 5)) || "계속",
        gaap: str(cell(ws, r, 7)) || "일반",
        scope: str(cell(ws, r, 10)),
        ep: str(cell(ws, r, 11)),
        fee: numv(cell(ws, r, 12)),
        contractDate: fdate(cell(ws, r, 13)),
        incharge: str(cell(ws, r, 18)),
        eqcr: "", stagesDone: [], opinion: "", est26: 0,
      });
    }
    // 감사총괄에서 EQCR/단계 보강
    if (S["감사총괄"]) {
      const os = S["감사총괄"]; const d2 = dims(os); const byName = {};
      for (let r = 1; r <= d2.maxR; r++) {
        const n = str(cell(os, r, 1)); if (!n || SKIP_NAMES.has(n)) continue;
        const e = str(cell(os, r, 3)).toLowerCase();
        byName[n] = { eqcr: e === "yes" || e === "y" || e === "o" ? "Y" : "", stagesDone: STAGES.filter((s, i) => str(cell(os, r, 5 + i)) !== "") };
      }
      rows.forEach((x) => { if (byName[x.name]) { x.eqcr = byName[x.name].eqcr; x.stagesDone = byName[x.name].stagesDone; } });
    }
    // 투입시간집계에서 '26예상 보강
    if (S["투입시간집계"]) {
      const ts = S["투입시간집계"]; const d3 = dims(ts); const est = {};
      for (let r = 1; r <= d3.maxR; r++) { const n = str(cell(ts, r, 1)); if (!n) continue; est[n] = numv(cell(ts, r, 3)); }
      rows.forEach((x) => { if (est[x.name] != null) x.est26 = est[x.name]; });
    }
    out.audit = rows; counts.audit = rows.length;
  }

  // ---- 감사총괄 → overview ----
  if (S["감사총괄"]) {
    const ws = S["감사총괄"]; const { maxR } = dims(ws); const rows = [];
    for (let r = 1; r <= maxR; r++) {
      const n = str(cell(ws, r, 1)); if (!n || SKIP_NAMES.has(n)) continue;
      const e = str(cell(ws, r, 3)).toLowerCase();
      const stages = {}; STAGES.forEach((s, i) => (stages[s] = fdate(cell(ws, r, 5 + i))));
      rows.push({ id: "ov" + (rows.length + 1), name: n, incharge: str(cell(ws, r, 2)), eqcr: e === "yes" || e === "y" || e === "o" ? "Y" : "", contractDate: fdate(cell(ws, r, 4)), stages });
    }
    out.overview = rows; counts.overview = rows.length;
  }

  // ---- 26감사공시결과 → disclosure ----
  if (S["26감사공시결과"]) {
    const ws = S["26감사공시결과"]; const { maxR } = dims(ws); const rows = [];
    for (let r = 1; r <= maxR; r++) {
      const n = str(cell(ws, r, 1)); if (!n || SKIP_NAMES.has(n)) continue;
      rows.push({
        id: "dc" + (rows.length + 1), name: n,
        incharge: str(cell(ws, r, 2)), ep: str(cell(ws, r, 3)),
        discloseDate: fdate(cell(ws, r, 4)), opinion: str(cell(ws, r, 5)), reportDate: fdate(cell(ws, r, 6)),
        asset: numv(cell(ws, r, 7)), liab: numv(cell(ws, r, 8)), equity: numv(cell(ws, r, 9)),
        sales: numv(cell(ws, r, 10)), netIncome: numv(cell(ws, r, 11)), agmDate: fdate(cell(ws, r, 12)), auditHours: numv(cell(ws, r, 13)),
      });
    }
    out.disclosure = rows; counts.disclosure = rows.length;
  }

  // ---- 투입시간집계 → timesheet ----
  if (S["투입시간집계"]) {
    const ws = S["투입시간집계"]; const { maxR } = dims(ws); const rows = [];
    for (let r = 1; r <= maxR; r++) {
      const n = str(cell(ws, r, 1)); if (!n || SKIP_NAMES.has(n)) continue;
      const hours = {}; TS_PERSONS.forEach((p) => (hours[p] = numv(cell(ws, r, TS_COL[p]))));
      rows.push({ id: "ts" + (rows.length + 1), name: n, prev25: numv(cell(ws, r, 2)), est26: numv(cell(ws, r, 3)), eqcr: str(cell(ws, r, 4)).toLowerCase() === "yes" ? "Y" : "", hours });
    }
    out.timesheet = rows; counts.timesheet = rows.length;
  }

  // ---- 스케줄 → schedule ----
  if (S["스케줄"]) {
    const ws = S["스케줄"]; const { maxR, maxC } = dims(ws);
    // 날짜 열
    const dateCols = [];
    for (let c = 1; c <= maxC; c++) { const v = cell(ws, 0, c); if (v instanceof Date) dateCols.push([c, fdate(v)]); }
    // 좌측 라벨(소유자) forward-fill
    const labelRows = [];
    for (let r = 3; r <= maxR; r++) { const v = str(cell(ws, r, 0)); if (v) labelRows.push([r, v]); }
    const ownerFor = (r) => { let own = null; for (const [lr, lb] of labelRows) { if (lr <= r) own = lb; else break; } return own; };
    const items = [];
    for (let r = 3; r <= maxR; r++) {
      const own = ownerFor(r); if (!own) continue;
      for (const [c, d] of dateCols) {
        const v = cell(ws, r, c);
        if (v != null && v !== "" && v !== 0) items.push({ id: "sch" + (items.length + 1), owner: own, date: d, task: str(v) });
      }
    }
    out.schedule = items; counts.schedule = items.length;
  }

  return { data: out, counts };
}
