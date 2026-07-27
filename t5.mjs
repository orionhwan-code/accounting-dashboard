import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const p = await b.newPage({ viewport:{width:1440,height:900}, deviceScaleFactor:2 });
await p.goto('http://localhost:3000',{waitUntil:'networkidle'}); await p.waitForTimeout(600);
await p.locator('input[placeholder="Employee ID"]').fill('Jaac');
await p.locator('input[type="password"]').fill('jungang2026');
await p.getByRole('button',{name:'로그인'}).click(); await p.waitForTimeout(900);
await p.getByRole('button',{name:/편집하기/}).click(); await p.waitForTimeout(300);
await p.getByRole('button',{name:/⠿ 박권종/}).click(); await p.waitForTimeout(400);
const sec=p.locator('section#person_1');
await sec.getByRole('button',{name:/행 추가/}).click(); await p.waitForTimeout(300);
const row=sec.locator('table tbody tr').first();
await row.locator('input').first().fill('2026-07-10');
await row.locator('select').selectOption({index:1});
const company=await row.locator('select').inputValue();
await row.locator('input[type=number]').fill('40'); await row.locator('input[type=number]').blur();
await p.waitForTimeout(400);
// 편집 완료
await p.getByRole('button',{name:/편집 완료/}).click(); await p.waitForTimeout(400);
await p.getByRole('link',{name:'타임시트',exact:true}).click(); await p.waitForTimeout(600);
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
console.log(`타임시트 [${company}] 박권종 =`, val, '(expect 40)');
await p.locator('section#timesheet').screenshot({path:'/home/claude/m_timesheet.png'});
// 박권종 시트 화면도
await p.getByRole('link',{name:'박권종',exact:true}).click(); await p.waitForTimeout(500);
await p.locator('section#person_1').screenshot({path:'/home/claude/m_person.png'});
// 스케줄 편집 화면
await p.getByRole('button',{name:/편집하기/}).click(); await p.waitForTimeout(300);
await p.getByRole('button',{name:/⠿ 스케줄/}).click(); await p.waitForTimeout(500);
await p.locator('section#schedule').screenshot({path:'/home/claude/m_schedule.png'});
await b.close();
