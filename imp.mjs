import { chromium } from 'playwright';
const FILE="/root/.claude/uploads/dd4082df-2ff0-5091-a518-bb508afbfeb7/c4a801de-2026_____.xlsx";
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const p = await b.newPage({ viewport:{width:1200,height:820}, deviceScaleFactor:2 });
const errs=[]; p.on('pageerror',e=>errs.push(e.message));
p.on('dialog', d=> d.accept());
await p.goto('http://localhost:3000',{waitUntil:'networkidle'}); await p.waitForTimeout(700);
await p.locator('input[placeholder="Employee ID"]').fill('Jaac');
await p.locator('input[type="password"]').fill('jungang2026');
await p.getByRole('button',{name:'로그인'}).click(); await p.waitForTimeout(1200);
await p.getByRole('link',{name:'사용자 관리',exact:true}).click(); await p.waitForTimeout(600);
// 파일 선택 (hidden input)
await p.locator('section#users input[type=file]').setInputFiles(FILE);
await p.waitForTimeout(2500);
const msg = await p.getByText(/가져오기 완료|찾지 못|읽지 못/).innerText().catch(()=> '(메시지없음)');
console.log('import msg:', msg);
await p.locator('section#users').screenshot({path:'/home/claude/up_import.png'});
// 감사 진행현황 건수 확인
await p.getByRole('link',{name:'감사 진행현황',exact:true}).click(); await p.waitForTimeout(700);
const auditRows = await p.locator('section#audit table tbody tr').count();
console.log('감사 진행현황 행수:', auditRows);
console.log('errors:', errs.length?errs.join(' | '):'none');
await b.close();
