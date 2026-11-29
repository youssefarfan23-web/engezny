import puppeteer from 'puppeteer-core'; import { start } from './server.mjs';
const srv = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' });
const sleep = (t) => new Promise(r => setTimeout(r, t)); let pass = 0, fail = 0; const ok = (m, c) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
for (const [W, night] of [[390, false], [1280, true]]) {
  const cx = await br.createBrowserContext(); const p = await cx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  let sent = null;
  await p.setRequestInterception(true); p.on('request', async r => { const u = r.url(); if (u.includes('/api/prompt')) { if (r.method() === 'OPTIONS') return r.respond({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } }); sent = JSON.parse(r.postData()); const x = await fetch('https://engezny-api.youssefarfan23.workers.dev/api/prompt', { method: 'POST', headers: { 'content-type': 'application/json' }, body: r.postData() }); return r.respond({ status: x.status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: await x.text() }); } if (u.includes('/api/')) return r.respond({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"ok":true}' }); r.continue(); });
  await p.setViewport({ width: W, height: 1000, isMobile: W < 700, hasTouch: W < 700 });
  await p.goto('http://localhost:18080/', { waitUntil: 'load' }); await sleep(1800); await p.evaluate(() => document.querySelector('.eg-wel-x')?.click()); await sleep(300);
  if (night) await p.evaluate(() => document.querySelector('.eg-app').setAttribute('data-theme', 'night'));
  await p.evaluate(() => document.querySelector('.pg-cta').click()); await sleep(600);
  // logos in picker
  await p.click('#pg-tool'); await sleep(1500);
  const lg = await p.evaluate(() => ({ rows: document.querySelectorAll('.pg-pop li').length, imgs: document.querySelectorAll('.pg-pop li .eg-logo').length, on: document.querySelectorAll('.pg-pop li .eg-logo.is-on').length }));
  console.log(W, 'logos', JSON.stringify(lg)); ok('logos load', lg.on > 0);
  await p.screenshot({ path: `shots/pg-logos-${W}-${night ? 'night' : 'light'}.png` });
  await p.click('.pg-pop li:nth-child(2)'); await sleep(500);
  ok('selected shows logo', await p.evaluate(() => !!document.querySelector('.pg-pick-btn .eg-logo')));
  const inp = await p.$('input[type=file]');
  await inp.uploadFile('/tmp/af/ref.jpg', '/tmp/af/brief.txt', '/tmp/af/clip.mp4', '/tmp/af/doc.pdf', '/tmp/af/bad.xlsx'); await sleep(9000);
  const li = await p.evaluate(() => [...document.querySelectorAll('.pg-att-l li span')].map(x => x.textContent)); console.log(li, await p.evaluate(() => document.querySelector('.pg-att .pg-err')?.textContent));
  ok('4 attachments listed', li.length === 4); ok('xlsx rejected with msg', /bad\.xlsx/.test(await p.evaluate(() => document.querySelector('.pg-att .pg-err')?.textContent || '')));
  await p.type('#pg-req', 'اعمل لي إعلان مشابه لمحل بيتزا'); await p.screenshot({ path: `shots/pg-att-${W}-${night ? 'night' : 'light'}.png` });
  await p.click('.pg-go'); await sleep(40000);
  console.log('sent images', sent?.attachments?.images?.length, 'docs', sent?.attachments?.docs?.map(d => d.name + ':' + d.text.length));
  ok('images sent (jpg+video 3+...)', (sent?.attachments?.images?.length || 0) >= 4); ok('docs sent', sent?.attachments?.docs?.length === 2);
  const out = await p.evaluate(() => document.querySelector('#pg-out')?.value || ''); console.log('OUT', out.slice(0, 300)); ok('result', out.length > 20);
  const st = await p.evaluate(() => JSON.stringify([localStorage, sessionStorage]) + document.cookie); ok('no pizza in storage', !/Pizza|بيتزا|Margherita/.test(st));
  await p.screenshot({ path: `shots/pg-attres-${W}-${night ? 'night' : 'light'}.png` });
  await p.click('.pg-att-l li button'); await sleep(200);
  ok('remove works', (await p.$$('.pg-att-l li')).length === 3);
  ok('errors ' + errs.join('|'), errs.length === 0); await cx.close();
}
console.log('pass', pass, 'fail', fail); await br.close(); process.exit(0);
