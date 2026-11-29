import puppeteer from 'puppeteer-core'; import { start } from './server.mjs';
const srv = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' });
const sleep = (t) => new Promise(r => setTimeout(r, t)); const out = {};
const css = { none: '', nonbg: '.eg-app *:not(.eg-bg):not(.eg-bg *){animation:none!important}', nonbg2: '.eg-app :not(.eg-bg *)::before,.eg-app :not(.eg-bg *)::after{animation:none!important}', allbutmesh: '*,*::before,*::after{animation:none!important}', bgonly: '.eg-app > :not(.eg-bg), .eg-app > :not(.eg-bg) *{animation:none!important}' };
for (const [k, v] of Object.entries(css)) {
  const cx = await br.createBrowserContext(); const p = await cx.newPage();
  await p.evaluateOnNewDocument(() => { Object.defineProperty(navigator, 'languages', { get: () => ['ar'] }); });
  await p.setViewport({ width: 390, height: 900, isMobile: true });
  await p.goto('http://localhost:18080/', { waitUntil: 'load' }); await sleep(1200);
  await p.click('.eg-wel-go').catch(()=>{}); await sleep(500);
  const c = await p.createCDPSession(); await c.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  if (v) await p.addStyleTag({ content: v });
  await sleep(500); const a = await p.metrics(); await sleep(3000); const b = await p.metrics(); out[k] = Math.round((b.TaskDuration - a.TaskDuration) * 1000);
  await cx.close();
}
console.log(JSON.stringify(out)); await br.close(); process.exit(0);
