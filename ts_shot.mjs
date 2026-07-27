import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const p = await b.newPage({ viewport: { width: 1440, height: 950 }, deviceScaleFactor: 2 });
const errs=[]; p.on('pageerror',e=>errs.push(e.message));
await p.goto('http://localhost:3000', { waitUntil: 'networkidle' });
await p.waitForTimeout(600);
await p.locator('input[placeholder="Employee ID"]').fill('Jaac');
await p.locator('input[type="password"]').fill('jungang2026');
await p.getByRole('button', { name: '로그인' }).click();
await p.waitForTimeout(900);
// 편집 모드 켜기
await p.getByRole('button', { name: /편집하기/ }).click();
await p.waitForTimeout(400);
// 인별시트로 이동, 담당자 옵션 확인, 연준호의 첫 회사에 시간 입력
await p.getByRole('link', { name: '인별시트', exact:true }).click();
await p.waitForTimeout(800);
const opts = await p.locator('select').first().locator('option').allInnerTexts();
console.log('인별 담당자 옵션:', JSON.stringify(opts));
// 연준호 선택
await p.locator('select').first().selectOption('연준호');
await p.waitForTimeout(400);
// 첫 회사 연준호 투입시간 입력칸에 40 입력
const firstNum = p.locator('table tbody tr').first().locator('input[type=number]').first();
await firstNum.fill('40');
await p.waitForTimeout(400);
await p.screenshot({ path: '/home/claude/h_person.png' });
// 타임시트로 이동해 연준호 열에 40 반영됐는지 확인
await p.getByRole('link', { name: '타임시트', exact:true }).click();
await p.waitForTimeout(800);
await p.screenshot({ path: '/home/claude/h_timesheet.png' });
console.log('errors:', errs.length?errs.join(' | '):'none');
await b.close();
