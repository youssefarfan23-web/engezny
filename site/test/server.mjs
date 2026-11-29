// Local test server: serves dist/ on :18080 and the Code.gs mock backend on :18081 (CORS * like Apps Script).
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { makeBackend } from './gas-mock.mjs';
export function start() {
  const B = makeBackend(new URL('../backend/Code.gs', import.meta.url).pathname); const dist = new URL('../dist/', import.meta.url).pathname;
  const lat = Number(process.env.LAT || 0); let down = false;
  const api = http.createServer((q, s) => {
    s.setHeader('Access-Control-Allow-Origin', '*');
    if (q.url === '/down') { down = true; s.end('ok'); return; } if (q.url === '/up') { down = false; s.end('ok'); return; }
    if (q.method !== 'POST') { s.end('{"ok":true}'); return; }
    if (down) { s.destroy(); return; }
    let b = ''; q.on('data', (c) => (b += c)); q.on('end', () => { setTimeout(() => { s.setHeader('Content-Type', 'application/json'); try { s.end(JSON.stringify(B.call(JSON.parse(b)))); } catch (e) { s.end('{"ok":false,"error":"server_error"}'); } }, lat); });
  }).listen(18081);
  const web = http.createServer((q, s) => { let f = path.join(dist, q.url.split('?')[0] === '/' ? 'index.html' : q.url.split('?')[0]); if (!fs.existsSync(f)) f = path.join(dist, 'index.html'); if (f.endsWith('config.js')) { s.setHeader('Content-Type', 'text/javascript'); s.end('window.ENGEZNY_CONFIG={API_URL:"http://localhost:18081/",CONTENT_URL:"https://engezny-api.youssefarfan23.workers.dev"}'); return; } s.setHeader('Content-Type', { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.svg': 'image/svg+xml' }[path.extname(f)] || 'application/octet-stream'); s.end(fs.readFileSync(f)); }).listen(18080);
  return { B, close: () => { api.close(); web.close(); } };
}
if (process.argv[1].endsWith('server.mjs')) start();
