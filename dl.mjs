import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const p = await b.newPage({ viewport:{width:1200,height:900}, deviceScaleFactor:2 });
const errs=[]; p.on('pageerror',e=>errs.push(e.message));
await p.goto('http://localhost:3000',{waitUntil:'networkidle'}); await p.waitForTimeout(700);
await p.locator('input[placeholder="Employee ID"]').fill('Jaac');
await p.locator('input[type="password"]').fill('jungang2026');
await p.getByRole('button',{name:'로그인'}).click(); await p.waitForTimeout(1200);
await p.getByRole('button',{name:/편집하기/}).click(); await p.waitForTimeout(400);
await p.evaluate(()=>window.scrollTo(0,0)); await p.waitForTimeout(300);
// 마감 일정 편집 섹션 존재 확인
const hasEditor = await p.getByText('마감 일정 편집').count();
console.log('마감 편집 UI 있음:', hasEditor>0);
await p.screenshot({path:'/home/claude/up_deadline.png', clip:{x:0,y:120,width:1200,height:760}});
console.log('errors:', errs.length?errs.join(' | '):'none');
await b.close();
