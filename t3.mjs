import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const p = await b.newPage({ viewport:{width:1440,height:900}, deviceScaleFactor:2 });
const errs=[]; p.on('pageerror',e=>errs.push(e.message));
await p.goto('http://localhost:3000',{waitUntil:'networkidle'}); await p.waitForTimeout(600);
await p.locator('input[placeholder="Employee ID"]').fill('Jaac');
await p.locator('input[type="password"]').fill('jungang2026');
await p.getByRole('button',{name:'로그인'}).click(); await p.waitForTimeout(900);
await p.getByRole('button',{name:/편집하기/}).click(); await p.waitForTimeout(400);
// 편집모드 라벨(button)로 박권종 이동
await p.getByRole('button',{name:/⠿ 박권종/}).click(); await p.waitForTimeout(600);
const sec = p.locator('section#person_1');
await sec.getByRole('button',{name:/행 추가/}).click(); await p.waitForTimeout(400);
const row = sec.locator('table tbody tr').first();
await row.locator('input').first().fill('2026-07-10');
await row.locator('select').selectOption({index:1}); // 첫 회사
const companyPicked = await row.locator('select').inputValue();
await row.locator('input[type=number]').fill('40'); await row.locator('input[type=number]').blur();
await p.waitForTimeout(500);
console.log('선택회사:', companyPicked, ' 박권종 합계:', await sec.locator('tfoot td').last().innerText());
// 캘린더 셀 추가 테스트
await p.getByRole('button',{name:/⠿ 스케줄/}).click(); await p.waitForTimeout(600);
const before = (await p.locator('section#schedule table tbody td button', {hasText:'추가'}).count());
await p.locator('section#schedule').getByRole('button',{name:'+ 추가'}).first().click(); await p.waitForTimeout(400);
const areas = await p.locator('section#schedule textarea').count();
console.log('캘린더 textarea(편집칸) 수:', areas);
// 타임시트 확인
await p.getByRole('button',{name:/⠿ 타임시트/}).click(); await p.waitForTimeout(600);
const ts=p.locator('section#timesheet'); const headers=await ts.locator('thead th').allInnerTexts();
const idx=headers.findIndex(h=>h.trim()==='박권종');
const rows=ts.locator('table tbody tr'); const n=await rows.count(); let val='?';
for(let i=0;i<n;i++){ const c=await rows.nth(i).locator('td').allInnerTexts(); if(c[0].includes(companyPicked.replace(/\(주\)|㈜/g,''))||c[0]===companyPicked){ val=c[idx]; break; } }
console.log('타임시트 해당회사 박권종값:', val,'(expect 40)');
await p.screenshot({path:'/home/claude/m_timesheet.png'});
console.log('errors:', errs.length?errs.join(' | '):'none');
await b.close();
