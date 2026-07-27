import * as XLSX from "xlsx";

// rows: 객체 배열 (키가 열 머리글). filename은 .xlsx 포함.
export function downloadExcel(filename, rows, sheetName = "Sheet1") {
  const ws = XLSX.utils.json_to_sheet(rows.length ? rows : [{}]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  XLSX.writeFile(wb, filename);
}
