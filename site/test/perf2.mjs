import puppeteer from 'puppeteer-core';
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' });
async function run(label, setup) { const p = await br.newPage(); await p.setViewport({ width: 1280, height: 800 }); if (setup) await setup(p); await p.goto('https://engezny-tools.netlify.app/', { waitUntil: 'load' }); await new Promise(r => setTimeout(r, 2500));
  if (label.includes('nofilter')) await p.addStyleTag({ content: '*{backdrop-filter:none!important;-webkit-backdrop-filter:none!important}' });
  if (label.includes('noanim')) await p.addStyleTag({ content: '*,*::before,*::after{animation:none!important}' });
  const a = await p.metrics(); await new Promise(r => setTimeout(r, 3000)); const b = await p.metrics(); console.log(label.padEnd(28), 'idle task s/3s:', (b.TaskDuration - a.TaskDuration).toFixed(2)); await p.close(); }
await run('baseline'); await run('reduced-motion', p => p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }])); await run('nofilter'); await run('noanim'); await run('nofilter+noanim');
await br.close();
