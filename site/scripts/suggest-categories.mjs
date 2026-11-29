// Usage:
//   node scripts/suggest-categories.mjs "Tool name" "what it does (any language)"
//   node scripts/suggest-categories.mjs --check      (validate all tools: ids, categories, duplicates)
// A tool in src/tools.ts has `cat` (main category) and `cats` (ALL its categories, main first).
// To add a tool, pick several categories, e.g. cats: ["imagegen", "ai"]. The tool is stored once.
// This script suggests categories from keywords (it is a keyword matcher, not an AI), you review and edit.
import fs from 'node:fs';
const src = fs.readFileSync(new URL('../src/tools.ts', import.meta.url), 'utf8').replace(/export type[^\n]*\n/g, '').replace(/export const (\w+): \w+\[\]/g, 'export const $1');
const tmp = new URL('./.tools-tmp.mjs', import.meta.url); fs.writeFileSync(tmp, src);
const { tools, cats } = await import(tmp.href); fs.unlinkSync(tmp);
const HINTS = {
  ai: 'ai ذكاء اصطناعي chatbot llm gpt model نموذج', imagegen: 'image generat توليد صور text-to-image midjourney diffusion', imageedit: 'edit photo تعديل صور editor compress ضغط convert crop',
  bgremove: 'background remov خلفية cutout', upscale: 'upscal enhance تكبير جودة resolution', fonts: 'font خط خطوط typeface typography', colors: 'color palette gradient ألوان لوحة تدرج',
  icons: 'icon أيقونة svg vector فيكتور illustration رسومات', mockups: 'mockup موك psd', stock: 'stock photo صور png ستوك footage', textures: 'texture pattern brush فرش خامات باترن',
  inspo: 'inspiration inspo gallery إلهام مراجع showcase', logo: 'logo brand شعار هوية', video: 'video motion animation فيديو مونتاج موشن editing', audio: 'audio voice sound music صوت موسيقى تعليق',
  software: 'software app برنامج desktop open-source', plugins: 'plugin extension add-on بلجن إضافة', three: '3d model blender ثري دي مجسم', templates: 'template قالب قوالب slides',
  learn: 'learn course tutorial تعلم دروس', productivity: 'productivity notes tasks مهام ملاحظات whiteboard pdf', print: 'print cmyk pdf طباعة مقاسات', paid: 'paid subscription مدفوع اشتراك',
};
if (process.argv[2] === '--check') {
  const ids = new Set(cats.map((c) => c.id)); let bad = 0; const seen = new Set();
  for (const t of tools) {
    const e = [];
    if (seen.has(t.id)) e.push('duplicate id'); seen.add(t.id);
    if (!Array.isArray(t.cats) || !t.cats.length) e.push('no cats');
    else { if (t.cats[0] !== t.cat) e.push('cats[0] must equal cat'); if (new Set(t.cats).size !== t.cats.length) e.push('repeated category'); if (t.cats.some((c) => !ids.has(c))) e.push('unknown category'); }
    if (e.length) { bad++; console.log('BAD', t.id, t.name, e.join(', ')); }
  }
  console.log(`${tools.length} tools, ${bad} problems, ${tools.reduce((n, t) => n + t.cats.length, 0)} category links`); process.exit(bad ? 1 : 0);
}
const text = (process.argv.slice(2).join(' ')).toLowerCase();
if (!text) { console.log('Give a name and description.'); process.exit(1); }
const score = Object.entries(HINTS).map(([id, h]) => [id, h.split(' ').filter((w) => text.includes(w)).length]).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
console.log(score.length ? 'Suggested categories (review before saving): ' + score.slice(0, 5).map(([id]) => id).join(', ') : 'No suggestion, pick manually.');
console.log('Existing ids:', cats.map((c) => c.id).join(', '));
