import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const p = await b.newPage({ viewport:{width:1440,height:900}, deviceScaleFactor:2 });
const errs=[]; p.on('pageerror',e=>errs.push(e.message));
await p.goto('http://localhost:3000',{waitUntil:'networkidle'}); await p.waitForTimeout(600);
await p.locator('input[placeholder="Employee ID"]').fill('Jaac');
await p.locator('input[type="password"]').fill('jungang2026');
await p.getByRole('button',{name:'로그인'}).click(); await p.waitForTimeout(900);
await p.getByRole('button',{name:/편집하기/}).click(); await p.waitForTimeout(400);
await p.getByRole('button',{name:/⠿ 박권종/}).click(); await p.waitForTimeout(500);
const sec=p.locator('section#person_1');
await sec.getByRole('button',{name:/행 추가/}).click(); await p.waitForTimeout(300);
const row=sec.locator('table tbody tr').first();
await row.locator('input').first().fill('2026-07-10');
await row.locator('select').selectOption({index:1});
const company=await row.locator('select').inputValue();
await row.locator('input[type=number]').fill('40'); await row.locator('input[type=number]').blur();
await p.waitForTimeout(500);
// localStorage에서 검증
const check = await p.evaluate((company)=>{
  const d=JSON.parse(localStorage.getItem('acc-dashboard-v4'));
  const log=d.timelog.filter(e=>e.person==='박권종');
  return { logCount:log.length, sample:log[0], company };
}, company);
console.log('저장된 박권종 로그:', JSON.stringify(check));
// 타임시트로 이동 후 해당 회사 박권종 열 값 읽기 (DOM)
await p.getByRole('button',{name:/⠿ 타임시트/}).click(); await p.waitForTimeout(600);
const val = await p.evaluate((company)=>{
  const ts=document.getElementById('timesheet');
  const ths=[...ts.querySelectorAll('thead th')].map(t=>t.textContent.trim());
  const idx=ths.indexOf('박권종');
  for(const tr of ts.querySelectorAll('tbody tr')){
    const tds=[...tr.querySelectorAll('td')];
    if(tds[0] && tds[0].textContent.trim()===company) return tds[idx].textContent.trim();
  }
  return 'notfound';
}, company);
console.log(`타임시트 [${company}] 박권종 열 =`, val, '(expect 40)');
console.log('errors:', errs.length?errs.join(' | '):'none');
await b.close();
