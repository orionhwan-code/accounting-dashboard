/**
 * 중앙 회계법인 업무관리 보드 — 구글 시트 저장용 Apps Script
 * 사용법: 구글 시트에서 [확장 프로그램] → [Apps Script] 에 이 코드를 붙여넣고,
 *        [배포] → [새 배포] → 유형 "웹 앱" → 실행: 나, 액세스: 모든 사용자 → 배포.
 *        생성된 "웹 앱 URL" 을 Vercel 환경변수 SHEET_WEBHOOK_URL 에 넣습니다.
 */

var SHEET_NAME = "DB";
var CHUNK = 40000; // 셀 1개 최대 약 5만자 → 4만자 단위로 나눠 저장

function doGet() {
  return json(readBlob());
}

function doPost(e) {
  var body = {};
  try { body = JSON.parse(e.postData.contents || "{}"); } catch (err) {}
  writeBlob(JSON.stringify(body.data != null ? body.data : {}));
  return json({ ok: true, updatedAt: readTimestamp() });
}

function sheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) sh = ss.insertSheet(SHEET_NAME);
  return sh;
}

function writeBlob(str) {
  var sh = sheet();
  sh.clearContents();
  var chunks = [];
  for (var i = 0; i < str.length; i += CHUNK) chunks.push([str.substr(i, CHUNK)]);
  if (chunks.length) sh.getRange(1, 1, chunks.length, 1).setValues(chunks);
  sh.getRange(1, 2).setValue(new Date().toISOString());
}

function readBlob() {
  var sh = sheet();
  var last = sh.getLastRow();
  if (!last) return { data: null, updatedAt: null };
  var col = sh.getRange(1, 1, last, 1).getValues().map(function (r) { return r[0]; }).join("");
  return { data: col ? JSON.parse(col) : null, updatedAt: readTimestamp() };
}

function readTimestamp() {
  var v = sheet().getRange(1, 2).getValue();
  return v ? String(v) : null;
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
