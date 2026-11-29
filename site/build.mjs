import esbuild from 'esbuild'; import fs from 'node:fs'; import path from 'node:path';
const BUILD_ID = String(Date.now());
fs.rmSync('dist', { recursive: true, force: true }); fs.mkdirSync('dist/assets', { recursive: true });
await esbuild.build({ entryPoints: ['src/main.tsx'], bundle: true, minify: true, format: 'esm', target: 'es2020', outdir: 'dist/assets', alias: { '@instinct/files': './src/shim.tsx' }, loader: { '.png': 'file' }, define: { 'process.env.NODE_ENV': '"production"', __BUILD__: JSON.stringify(BUILD_ID) }, logLevel: 'info' });
fs.copyFileSync('src/index.html', 'dist/index.html');
fs.copyFileSync('node_modules/pdfjs-dist/legacy/build/pdf.min.mjs', 'dist/pdf.lib.js'); fs.copyFileSync('node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs', 'dist/pdf.worker.js');
for (const f of fs.readdirSync('public')) fs.copyFileSync(path.join('public', f), path.join('dist', f));

fs.writeFileSync('dist/version.json', JSON.stringify({ build: BUILD_ID }));
