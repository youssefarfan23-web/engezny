// Reads optional attachments in the browser, in memory only. Nothing is stored. Images and video frames are shrunk to JPEG before they are sent.
export type Att = { id: number; name: string; kind: 'image' | 'video' | 'doc' | 'pdf'; images: { url: string; label: string }[]; text: string; note: string; thumb: string };
export class AttErr extends Error { code: string; constructor(code: string) { super(code); this.code = code; } }

export const LIMITS = { files: 5, imageMB: 15, docMB: 10, videoMB: 300, textChars: 12000, maxImages: 6 };
const TEXT_EXT = /\.(txt|md|markdown|csv|tsv|json|xml|html?|css|js|jsx|ts|tsx|py|java|c|cpp|h|go|rs|php|rb|sql|ya?ml|log|ini|toml|sh|srt|vtt)$/i;
const IMG_EXT = /\.(jpe?g|png|webp|gif|bmp|avif|svg)$/i;

function canvasJpeg(src: CanvasImageSource, w: number, h: number, max: number): string {
  const sc = Math.min(1, max / Math.max(w, h)); const cw = Math.max(1, Math.round(w * sc)), ch = Math.max(1, Math.round(h * sc));
  const c = document.createElement('canvas'); c.width = cw; c.height = ch; const g = c.getContext('2d'); if (!g) throw new AttErr('decode');
  g.fillStyle = '#fff'; g.fillRect(0, 0, cw, ch); g.drawImage(src, 0, 0, cw, ch);
  for (const q of [0.82, 0.7, 0.55, 0.4]) { const u = c.toDataURL('image/jpeg', q); if (u.length <= 420000) return u; }
  return c.toDataURL('image/jpeg', 0.3);
}
const thumbOf = (u: string) => u; // data URL already small; kept in memory only

async function readImage(file: File): Promise<Att> {
  if (file.size > LIMITS.imageMB * 1048576) throw new AttErr('size');
  let bmp: ImageBitmap; try { bmp = await createImageBitmap(file); } catch { throw new AttErr('decode'); }
  const url = canvasJpeg(bmp, bmp.width, bmp.height, 1024); bmp.close?.();
  return { id: 0, name: file.name, kind: 'image', images: [{ url, label: 'image: ' + file.name.slice(0, 50) }], text: '', note: '', thumb: thumbOf(url) };
}

async function readVideo(file: File): Promise<Att> {
  if (file.size > LIMITS.videoMB * 1048576) throw new AttErr('size');
  const src = URL.createObjectURL(file); const v = document.createElement('video'); v.muted = true; v.preload = 'auto'; v.playsInline = true; v.src = src;
  const wait = (ev: string, ms: number) => new Promise<void>((res, rej) => { const t = window.setTimeout(() => rej(new AttErr('decode')), ms); v.addEventListener(ev, () => { window.clearTimeout(t); res(); }, { once: true }); v.addEventListener('error', () => { window.clearTimeout(t); rej(new AttErr('decode')); }, { once: true }); });
  try {
    await wait('loadeddata', 20000);
    const d = v.duration; if (!isFinite(d) || d <= 0 || !v.videoWidth) throw new AttErr('decode');
    const n = d < 2 ? 1 : d < 8 ? 3 : 4; const imgs: { url: string; label: string }[] = [];
    for (let i = 0; i < n; i++) {
      const t = n === 1 ? 0 : Math.min(d - 0.1, (d * (i + 0.5)) / n); v.currentTime = t; await wait('seeked', 15000);
      imgs.push({ url: canvasJpeg(v, v.videoWidth, v.videoHeight, 768), label: `video frame ${i + 1} of ${n} at ${Math.round(t)}s: ${file.name.slice(0, 40)}` });
    }
    return { id: 0, name: file.name, kind: 'video', images: imgs, text: '', note: `${n}`, thumb: thumbOf(imgs[0].url) };
  } finally { v.removeAttribute('src'); v.load(); URL.revokeObjectURL(src); }
}

async function inflateRaw(data: Uint8Array): Promise<Uint8Array> {
  const ds = new DecompressionStream('deflate-raw'); const w = ds.writable.getWriter(); void w.write(data as unknown as BufferSource); void w.close();
  return new Uint8Array(await new Response(ds.readable).arrayBuffer());
}
async function readDocx(file: File): Promise<string> {
  const buf = new Uint8Array(await file.arrayBuffer()); const dv = new DataView(buf.buffer);
  let e = buf.length - 22; while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw new AttErr('decode');
  const cnt = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true);
  for (let i = 0; i < cnt; i++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const method = dv.getUint16(p + 10, true), csz = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
    const name = new TextDecoder().decode(buf.subarray(p + 46, p + 46 + nl)); p += 46 + nl + el + cl;
    if (name !== 'word/document.xml') continue;
    const lnl = dv.getUint16(off + 26, true), lel = dv.getUint16(off + 28, true); const raw = buf.subarray(off + 30 + lnl + lel, off + 30 + lnl + lel + csz);
    const xml = new TextDecoder().decode(method === 0 ? raw : await inflateRaw(raw));
    return xml.replace(/<\/w:p>/g, '\n').replace(/<w:tab\/>/g, '\t').replace(/<w:br\/>/g, '\n').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/\n{3,}/g, '\n\n');
  }
  throw new AttErr('decode');
}

let pdfLib: any = null;
async function readPdf(file: File): Promise<{ text: string; images: { url: string; label: string }[]; pages: number }> {
  if (!pdfLib) { try { const u = new URL('/pdf.lib.js', location.origin).href; pdfLib = await import(/* @vite-ignore */ u); pdfLib.GlobalWorkerOptions.workerSrc = new URL('/pdf.worker.js', location.origin).href; } catch { throw new AttErr('pdflib'); } }
  let doc: any; try { doc = await pdfLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false }).promise; } catch (e: any) { throw new AttErr(e && e.name === 'PasswordException' ? 'password' : 'decode'); }
  let text = ''; const pages = doc.numPages;
  for (let i = 1; i <= Math.min(pages, 40) && text.length < LIMITS.textChars; i++) { const pg = await doc.getPage(i); const tc = await pg.getTextContent(); text += tc.items.map((it: any) => it.str + (it.hasEOL ? '\n' : ' ')).join('') + '\n'; }
  const images: { url: string; label: string }[] = [];
  if (text.replace(/\s/g, '').length < 40) { // scanned pdf: no text layer, send the first pages as pictures instead
    for (let i = 1; i <= Math.min(pages, 3); i++) { const pg = await doc.getPage(i); const vp = pg.getViewport({ scale: 1.4 }); const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height; await pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise; images.push({ url: canvasJpeg(c, c.width, c.height, 1024), label: `pdf page ${i}: ${file.name.slice(0, 40)}` }); }
    text = '';
  }
  try { await doc.destroy(); } catch { /* ignore */ }
  return { text, images, pages };
}

export async function readAttachment(file: File, allow: { images: boolean; files: boolean; videos: boolean }): Promise<Att> {
  const n = file.name || 'file'; const mt = file.type || '';
  if (mt.startsWith('image/') || (!mt && IMG_EXT.test(n))) { if (!allow.images) throw new AttErr('off'); if (mt === 'image/svg+xml') throw new AttErr('type'); return readImage(file); }
  if (mt.startsWith('video/')) { if (!allow.videos) throw new AttErr('off'); return readVideo(file); }
  if (!allow.files) throw new AttErr('off');
  if (file.size > LIMITS.docMB * 1048576) throw new AttErr('size');
  const clip = (t: string) => { t = t.replace(/\u0000/g, '').trim(); return t.length > LIMITS.textChars ? t.slice(0, LIMITS.textChars) : t; };
  if (mt === 'application/pdf' || /\.pdf$/i.test(n)) { const r = await readPdf(file); const t = clip(r.text); if (!t && !r.images.length) throw new AttErr('empty'); return { id: 0, name: n, kind: 'pdf', images: r.images, text: t, note: r.images.length ? 'scan' : r.text.length > LIMITS.textChars ? 'cut' : '', thumb: r.images[0]?.url || '' }; }
  if (/\.docx$/i.test(n)) { const t = clip(await readDocx(file)); if (!t) throw new AttErr('empty'); return { id: 0, name: n, kind: 'doc', images: [], text: t, note: '', thumb: '' }; }
  if (TEXT_EXT.test(n) || mt.startsWith('text/') || mt === 'application/json') { const full = await file.text(); const t = clip(full); if (!t) throw new AttErr('empty'); return { id: 0, name: n, kind: 'doc', images: [], text: t, note: full.length > LIMITS.textChars ? 'cut' : '', thumb: '' }; }
  throw new AttErr('type');
}
