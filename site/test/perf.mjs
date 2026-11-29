import puppeteer from 'puppeteer-core';
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' }); const p = await br.newPage(); await p.setViewport({ width: 1280, height: 800 });
const t0 = Date.now(); const rs = {}; p.on('request', r => rs[r.url()] = Date.now()); p.on('requestfinished', r => console.log(String(Date.now() - rs[r.url()]).padStart(5), 'ms', r.url().slice(0, 100))); p.on('requestfailed', r => console.log('FAIL', r.url().slice(0, 100), r.failure()?.errorText));
await p.goto('https://engezny.youssefarfan23.workers.dev/', { waitUntil: 'load' }); console.log('load', Date.now() - t0);
await new Promise(r => setTimeout(r, 1500)); const m = await p.metrics(); console.log('scripting s', m.ScriptDuration.toFixed(2), 'layout s', m.LayoutDuration.toFixed(2), 'task s', m.TaskDuration.toFixed(2));
const fp = await p.evaluate(() => performance.getEntriesByType('paint').map(e => e.name + ':' + Math.round(e.startTime))); console.log(fp.join(' '));
// idle CPU over 3s
const a = await p.metrics(); await new Promise(r => setTimeout(r, 3000)); const b = await p.metrics(); console.log('idle task s over 3s:', (b.TaskDuration - a.TaskDuration).toFixed(2));
await br.close();
