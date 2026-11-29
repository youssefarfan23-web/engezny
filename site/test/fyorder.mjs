import puppeteer from 'puppeteer-core'; import { start } from './server.mjs';
const srv = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' });
const sleep = (t) => new Promise(r => setTimeout(r, t)); let fail=0; const ok=(m,c)=>{console.log((c?'ok':'FAIL')+' - '+m); if(!c) fail++;};
const cx = await br.createBrowserContext(); const p = await cx.newPage(); const errs=[]; p.on('pageerror', e=>errs.push(e.message));
const W = +process.env.W || 1280; const mobile = W < 700;
await p.evaluateOnNewDocument(() => { Object.defineProperty(navigator, 'languages', { get: () => ['ar'] }); });
await p.setViewport({ width: W, height: 900, isMobile: mobile, hasTouch: mobile });
await p.goto('http://localhost:18080/', { waitUntil: 'load' }); await sleep(1000);
await p.click('.eg-wel-go').catch(()=>{}); await sleep(500);
await p.evaluate(() => { const b = [...document.querySelectorAll('.eg-pf-gcard .eg-pf-chip')]; for (const i of [0,1,2,3]) b[i].click(); }); await sleep(200);
await p.click('.eg-pf-pop .eg-wel-go'); await sleep(600);
await p.evaluate(() => [...document.querySelectorAll('.eg-pf-home .eg-link')][0].click()); await sleep(800);
if (process.env.NIGHT) { await p.evaluate(() => { localStorage.setItem('engezny.theme.v1', '"night"'); }); await p.reload(); await sleep(1500); await p.evaluate(() => [...document.querySelectorAll('.eg-pf-home .eg-link')][0].click()); await sleep(800); }
const titles = () => p.$$eval('.fy-sec .fy-t', e => e.map(x => x.textContent));
const before = await titles(); console.log(before.slice(0,4));
await p.evaluate(() => [...document.querySelectorAll('.fy-acts .fv-pill')][0].click()); await sleep(600);
ok('edit mode shows handles', (await p.$$('.fy-head-row .fv-handle')).length >= 3);
await p.screenshot({ path: `shots/fyorder-edit-${W}${process.env.NIGHT?'-night':''}.png` });
// drag section 0 handle below section 1
const hs = await p.$$('.fy-head-row .fv-handle'); await hs[0].focus(); await p.keyboard.press('ArrowDown'); await sleep(700);
const after = await titles(); console.log(after.slice(0,4));
ok('section order changed by drag', after[0] === before[1] && after[1] === before[0]);
// tool drag inside first section
await p.evaluate(() => document.querySelectorAll('.fy-sec .fy-head')[0] && 0);
const names = () => p.$$eval('.fy-sec:first-child .eg-card-link', e => e.map(x => x.textContent.trim()));
await p.evaluate(() => document.querySelector('.fy-sec:first-child .fy-head').click()); await sleep(500);
const n0 = await names(); const th = await p.$$('.fy-sec:first-child .fv-card-handle'); await th[0].focus(); await p.keyboard.press('ArrowLeft'); await sleep(700);
const n1 = await names(); console.log(n0.slice(0,3), n1.slice(0,3));
ok('tool order changed by drag', n0.length>1 && n1[0] === n0[1]);
await p.evaluate(() => [...document.querySelectorAll('.fy-acts .fv-pill')][0].click()); await sleep(400);
await p.screenshot({ path: `shots/fyorder-done-${W}${process.env.NIGHT?'-night':''}.png` });
await p.reload(); await sleep(1500); await p.evaluate(() => [...document.querySelectorAll('.eg-pf-home .eg-link')][0].click()); await sleep(900);
const a2 = await titles(); ok('order persisted after reload', a2[0] === after[0] && a2[1] === after[1]);
const n2 = await names(); ok('tool order persisted', n2[0] === n1[0]);
await p.evaluate(() => [...document.querySelectorAll('.fy-acts .eg-link')].find(x=>/الأصلي/.test(x.textContent)).click()); await sleep(500);
const a3 = await titles(); ok('reset restores default', a3[0] === before[0]);
ok('no page errors', errs.length===0); if(errs.length) console.log(errs[0]);
await br.close(); srv.close && srv.close(); process.exit(fail?1:0);
