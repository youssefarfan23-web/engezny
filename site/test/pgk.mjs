import { start } from './server.mjs'; import puppeteer from 'puppeteer-core';
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' });
const sleep = (t) => new Promise(r => setTimeout(r, t)); let fail = 0; const ok = (m, c) => { console.log((c ? 'ok' : 'FAIL') + ' - ' + m); if (!c) fail++; };
const srv = start(); const p = await br.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.setViewport({ width: 1280, height: 900 }); await p.setCacheEnabled(false);
await p.setRequestInterception(true); let body = null; let mode429 = false;
p.on('request', r => { const u = r.url(); if (u.includes('/api/prompt') && r.method() === 'OPTIONS') r.respond({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } }); else if (u.includes('/api/prompt-left')) r.respond({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ ok: true, left: 5, max: 5, reset_in: 0 }) }); else if (u.includes('/api/prompt')) { body = JSON.parse(r.postData()); r.respond(mode429 ? { status: 429, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ ok: false, error: 'rate_limited', retry_after: 240 }) } : { status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ ok: true, prompt: 'Test prompt output for the selected tool' }) }); } else if (u.includes('workers.dev')) r.abort(); else r.continue(); });
await p.goto('http://localhost:18080/#/prompt', { waitUntil: 'networkidle0' }); await sleep(1500);
await p.evaluate(() => document.querySelector('.eg-wel-x,.eg-wel-go')?.click());
await p.click('#pg-tool'); await sleep(400);
const names = async (q) => { await p.evaluate((v) => { const i = document.querySelector('.pg-pop input'); i.value = ''; }, q); await p.click('.pg-pop input', { clickCount: 3 }); await p.keyboard.press('Backspace'); if (q) await p.type('.pg-pop input', q); await sleep(500); return p.evaluate(() => [...document.querySelectorAll('.pg-pop li')].map(l => l.innerText)); };
const all = await names(''); console.log('targets', all.length);
for (const [q, n, yes] of [['cursor', 'Cursor', true], ['copilot', 'Copilot', true], ['reesheh', 'Reesheh', true], ['notebook', 'NotebookLM', true], ['netlify', 'Netlify', false], ['anki', 'Anki', false], ['vercel', 'v0', true], ['gemini', 'Gemini', true], ['deepseek', 'DeepSeek', true], ['ai studio', 'Google AI Studio', true]]) { const l = await names(q); ok(`picker ${yes ? 'has' : 'excludes'} ${n}`, l.some(x => x.includes(n)) === yes); }
await names('cursor'); await p.click('.pg-pop li'); await sleep(300);
await p.type('#pg-req', 'اعمللي دالة get_user_name في utils.py على Python 3.11'); await p.click('.pg-go'); await sleep(900);
ok('request sent with tool kind code', body && body.tool && body.tool.kind === 'code'); console.log('BODY', JSON.stringify(body).slice(0, 220));
const t = await p.evaluate(() => document.querySelector('#pg-out')?.value); ok('result shown', /Test prompt/.test(t || ''));
await p.reload({ waitUntil: 'networkidle0' }); await sleep(800); await p.evaluate(() => document.querySelector('.eg-wel-x,.eg-wel-go')?.click());
await p.click('#pg-tool'); await sleep(300); await p.type('.pg-pop input', 'reesheh'); await sleep(400); await p.click('.pg-pop li'); await sleep(200); await p.type('#pg-req', 'لخصلي المحاضرة دي في 10 نقاط'); await p.click('.pg-go'); await sleep(900);
ok('study tool kind is study', body && body.tool && body.tool.kind === 'study'); console.log('KIND', body.tool.kind);

// language button state is read on every create, and the rate-limit message tells how long to wait
for (const [lab, code] of [[2, 'en'], [1, 'ar'], [0, 'auto']]) { await p.evaluate((i) => document.querySelectorAll('.pg-lang button')[i]?.click(), lab); await sleep(200); await p.click('.pg-go'); await sleep(700); ok('create sends outLang ' + code + ' (got ' + body.outLang + ')', body.outLang === code); }
mode429 = true; await p.click('.pg-go'); await sleep(700); const et = await p.evaluate(() => document.querySelector('.pg-err')?.innerText || ''); console.log('ERR', et.replace(/\n/g, ' ')); ok('rate limit message says 4 minutes', /4/.test(et)); mode429 = false;
const impl = await p.evaluate(() => [...document.querySelectorAll('.pg-acts button')].map(b => b.textContent)); console.log('ACTS', impl.join(' | '));
await p.evaluate(() => [...document.querySelectorAll('.pg-acts button')].find(b => /أعد صياغة|Rewrite/.test(b.textContent))?.click()); await sleep(700); ok('improve sends mode improve with previous text', body.mode === 'improve' && body.previous.length > 5);
ok('no page errors', errs.length === 0); await p.screenshot({ path: 'shots/prompt-study.png' });
console.log('FAILS', fail); await br.close(); process.exit(0);
