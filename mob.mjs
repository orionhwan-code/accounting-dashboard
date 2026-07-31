import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const p = await b.newPage({ viewport:{width:390,height:844}, deviceScaleFactor:2, isMobile:true });
const errs=[]; p.on('pageerror',e=>errs.push(e.message));
await p.goto('http://localhost:3000',{waitUntil:'networkidle'}); await p.waitForTimeout(700);
await p.screenshot({path:'/home/claude/mob_login.png'});
await p.locator('input[placeholder="Employee ID"]').fill('Jaac');
await p.locator('input[type="password"]').fill('jungang2026');
await p.getByRole('button',{name:'로그인'}).click(); await p.waitForTimeout(1000);
await p.evaluate(()=>window.scrollTo(0,0)); await p.waitForTimeout(300);
await p.screenshot({path:'/home/claude/mob_top.png'});
// 감사 진행현황
await p.getByRole('link',{name:'감사 진행현황',exact:true}).click().catch(()=>{}); await p.waitForTimeout(700);
await p.screenshot({path:'/home/claude/mob_audit.png'});
console.log('errors:', errs.length?errs.join(' | '):'none');
await b.close();
