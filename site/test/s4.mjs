import puppeteer from 'puppeteer-core';
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' });
for (const u of ['https://inkscape.org/gallery/=extension','https://texturelabs.org','https://unblast.com','https://registry.gimp.org','https://adstransparency.google.com']) {
  const p = await br.newPage(); try { const r = await p.goto(u, { waitUntil: 'domcontentloaded', timeout: 25000 }); console.log(r.status(), u, '|', (await p.title()).slice(0, 50), '|', p.url().slice(0, 70)); } catch (e) { console.log('ERR', u, e.message.slice(0, 60)); } await p.close(); }
await br.close(); process.exit(0);
