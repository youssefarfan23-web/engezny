import { cats, tools, type Tool } from './tools';
import { freeOf } from './ext';

export const norm = (s: string) => s.toLowerCase().replace(/[ً-ٰٟ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه');

type Intent = { cat: string; label: string; pats: string[] };
const I = (cat: string, label: string, pats: string[]): Intent => ({ cat, label, pats: pats.map(norm) });
const INTENTS: Intent[] = [
  I('logo', 'عمل شعار وهوية', ['شعار', 'لوجو', 'logo', 'هويه', 'براند', 'brand', 'identity']),
  I('mockups', 'عرض التصميم على منتج (موك أب)', ['موك', 'mockup', 'mock up', 'تيشيرت', 'شنطه', 'كوب', 'بوكس', 'علبه', 'تغليف', 'package', 'عرض التصميم', 'لافته', 'كارت شخصي', 'business card', 'غلاف', 'كتاب']),
  I('bgremove', 'إزالة خلفية', ['خلفيه', 'background', 'bg remove', 'remove bg', 'png شفاف', 'شفاف', 'transparent', 'cutout', 'عزل']),
  I('upscale', 'تحسين جودة وتكبير', ['تكبير', 'upscale', 'جوده', 'مش واضح', 'blur', 'مهزوزه', 'دقه', 'enhance', 'تحسين', 'اوضح', 'نتيجه ضعيفه', 'pixel', 'بيكسل']),
  I('imagegen', 'توليد صور بالذكاء الاصطناعي', ['توليد صور', 'ولد صور', 'ارسم', 'رسم بالذكاء', 'ai image', 'midjourney', 'prompt', 'بروميت', 'صوره بالذكاء', 'text to image', 'صور ai', 'خيال']),
  I('imageedit', 'تعديل الصور', ['تعديل صور', 'تعديل صوره', 'تعديل على صور', 'كروب', 'crop', 'ضغط', 'compress', 'تحويل صيغه', 'convert', 'resize', 'تغيير حجم', 'تصغير', 'فوتوشوب', 'photoshop', 'فلتر', 'edit photo', 'image edit', 'ريتاتش', 'retouch', 'تعديل']),
  I('fonts', 'خطوط', ['خط', 'خطوط', 'فونت', 'font', 'typography', 'تايبو', 'كتابه عربي', 'خط عربي', 'عربي خط']),
  I('colors', 'ألوان وتدرجات', ['لون', 'الوان', 'color', 'colour', 'palette', 'باليت', 'تدرج', 'gradient', 'تباين', 'contrast', 'ستايل لوني']),
  I('icons', 'أيقونات ورسومات فيكتور', ['ايقون', 'icon', 'فيكتور', 'vector', 'illustration', 'رسومات', 'ستيكر', 'sticker', 'svg', 'شخصيات كرتون', 'character']),
  I('stock', 'صور وفيديوهات جاهزة', ['ستوك', 'stock', 'صور جاهزه', 'صوره جاهزه', 'صور مجانيه', 'photo', 'فيديو جاهز', 'png جاهز', 'خلفيات صور', 'صور حقيقيه', 'صور للتصميم']),
  I('video', 'فيديو ومونتاج وموشن', ['فيديو', 'video', 'مونتاج', 'موشن', 'motion', 'animation', 'انيميشن', 'تحريك', 'ريلز', 'reels', 'تيك توك', 'tiktok', 'يوتيوب', 'youtube', 'intro', 'انترو', 'after effects', 'اعلان فيديو']),
  I('audio', 'صوت وموسيقى', ['صوت', 'audio', 'تعليق صوتي', 'voice', 'موسيقي', 'music', 'مؤثرات', 'sfx', 'بودكاست', 'podcast', 'ازاله ضوضاء', 'noise']),
  I('three', 'ثري دي', ['3d', 'ثري دي', 'مجسم', 'three', 'blender', 'خامات', 'model 3d', 'عرض ثلاثي']),
  I('templates', 'قوالب جاهزة', ['قالب', 'قوالب', 'بوستر', 'poster', 'فلاير', 'flyer', 'template', 'سوشيال', 'social', 'بوست', 'post', 'سلايد', 'presentation', 'عرض تقديمي', 'بوربوينت', 'powerpoint', 'سيره ذاتيه', 'cv', 'resume', 'انفوجرافيك', 'infographic', 'انستجرام', 'instagram', 'canva', 'كانفا']),
  I('learn', 'تعلم وكورسات', ['تعلم', 'اتعلم', 'كورس', 'course', 'دروس', 'tutorial', 'شرح', 'learn', 'مذاكره', 'ابدا', 'مبتدئ', 'beginner']),
  I('inspo', 'إلهام وأفكار', ['الهام', 'inspir', 'افكار', 'ideas', 'مرجع', 'reference', 'بورتفوليو', 'portfolio', 'behance', 'dribbble', 'عايز اشوف شغل', 'ترند']),
  I('print', 'طباعة', ['طباعه', 'print', 'pdf', 'cmyk', 'مطبعه', 'مقاسات', 'bleed', 'قص وطباعه', 'ملف للطباعه']),
  I('productivity', 'تنظيم وإنتاجية', ['تنظيم', 'مهام', 'task', 'ملاحظات', 'notes', 'مشروع', 'project', 'productivity', 'انتاجيه', 'جدول', 'عملاء', 'فواتير', 'invoice', 'تعاون', 'collab', 'مراجعه', 'feedback', 'ويرفريم', 'wireframe', 'تصميم واجهات', 'figma', 'ui', 'ux', 'whiteboard', 'مخطط', 'diagram', 'flow']),
  I('ai', 'شات وكتابة وبحث بالذكاء الاصطناعي', ['شات', 'chat', 'اكتب', 'كتابه', 'نص', 'محتوي', 'copy', 'ترجمه', 'translate', 'تلخيص', 'بحث', 'research', 'اسال', 'ذكاء اصطناعي', 'chatgpt', 'gemini', 'claude', 'كود', 'code', 'سكريبت', 'تحليل']),
  I('software', 'برامج تصميم', ['برنامج', 'software', 'ادوبي', 'adobe', 'illustrator', 'ايلستريتور', 'inkscape', 'gimp', 'photopea', 'بديل فوتوشوب', 'تصميم على الكمبيوتر']),
  I('plugins', 'بلجنز وإضافات', ['بلجن', 'plugin', 'اضافه', 'extension', 'اكستنشن', 'سكريبت افتر', 'preset', 'بريست']),
  I('textures', 'تكستشر وباترن وفرش', ['تكستشر', 'texture', 'باترن', 'pattern', 'فرشه', 'فرش', 'brush', 'خامه', 'grain', 'نويز', 'خلفيه نقوش']),
];

const EXTRA: Record<string, string[]> = {
  upscale: ['اكبر', 'كبر', 'تكبير', 'وضح', 'اوضح', 'واضح', 'جوده', '4k', 'hd', 'مهزوز', 'ضبابي', 'باهت', 'ترميم', 'صوره صغيره'],
  bgremove: ['ازال', 'شيل خلفي', 'امسح خلفي', 'احذف خلفي', 'فصل الخلفي', 'قص الصور', 'قص صوره'],
  logo: ['لوجو', 'شعار', 'علامه تجاريه'], fonts: ['خط', 'حروف', 'تايبو'],
  video: ['ريل', 'ريلز', 'مونتاج', 'قص فيديو', 'ركب فيديو', 'فيديو', 'تيك', 'شورت', 'shorts'],
  audio: ['تعليق صوتي', 'سجل صوت', 'صوت', 'اغاني', 'موسيق', 'ميوزك', 'فويس'],
  ai: ['ترجم', 'لخص', 'تلخيص', 'اكتب', 'كتابه', 'نص', 'شات', 'اشرح', 'ايميل', 'محتوي', 'كابشن', 'ملخص'],
  templates: ['بوستر', 'سوشيال', 'بوست', 'انستا', 'فيسبوك', 'ستوري', 'بانر', 'دعوه', 'فلاير', 'cv', 'سيره ذاتيه'],
  productivity: ['جدول', 'مهام', 'تنظيم', 'اوفيس', 'وورد', 'اكسل', 'word', 'excel'],
  three: ['3d', 'مجسم', 'ثلاثي'], icons: ['ايقون', 'ايكون'],
};
for (const it of INTENTS) for (const x of EXTRA[it.cat] || []) { const n = norm(x); if (!it.pats.includes(n)) it.pats.push(n); }

export type Pick = { t: Tool; score: number; why: string };
export type Rec = { understood: string[]; understoodCats: string[]; best: Pick | null; alts: Pick[]; steps: { label: string; t: Tool }[]; wantsPaid: boolean; wantsFree: boolean; empty: boolean };

const WORD = /[^a-z0-9ء-ي+]+/;
const STOP = new Set(['انا', 'عايز', 'عاوز', 'عايزه', 'اعمل', 'اعمله', 'هعمل', 'بيه', 'موقع', 'مواقع', 'ادوات', 'اداه', 'استخدم', 'استخدمه', 'استخدمها', 'عشان', 'علشان', 'ايه', 'اي', 'في', 'من', 'علي', 'عن', 'الي', 'مع', 'او', 'ده', 'دي', 'هو', 'لو', 'يعني', 'لي', 'لا', 'بس', 'كمان', 'احسن', 'افضل', 'ممكن', 'محتاج', 'محتاجه', 'رشحلي', 'اقترح', 'للـ', 'ال', 'the', 'a', 'to', 'for', 'i', 'want', 'need', 'and', 'of', 'tool', 'website', 'site']);

const toolText = (t: Tool) => norm([t.name, t.desc, t.kw].join(' '));
/** One typo allowed (a letter added, dropped or changed) for words of 5+ letters. */
const near = (a: string, b: string): boolean => {
  if (a === b) return true; if (a.length < 5 || b.length < 5 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++;
  if (a.length === b.length) return a.slice(i + 1) === b.slice(i + 1);
  return a.length > b.length ? a.slice(i + 1) === b.slice(i) : b.slice(i + 1) === a.slice(i);
};
const wordsCache = new Map<number, string[]>();
const wordsOf = (t: Tool) => { let w = wordsCache.get(t.id); if (!w) { w = toolText(t).split(WORD).filter((x) => x.length >= 5); wordsCache.set(t.id, w); } return w; };
const catAr = (id: string) => cats.find((c) => c.id === id)?.ar || id;

export function recommend(query: string): Rec {
  const q = norm(query);
  const wantsPaid = /مدفوع|paid|premium|احترافي|بفلوس|ادفع|pro\b/.test(q);
  const wantsFree = /ببلاش|مجاني|free|من غير فلوس|مجانا|بدون فلوس/.test(q);
  const tokens = q.split(WORD).filter((w) => w.length > 1 && !STOP.has(w));
  const hits = INTENTS.map((it) => {
    let n = 0;
    for (const p of it.pats) { if (q.includes(p)) n += p.length > 3 ? 2 : 1; else if (p.length >= 5 && !p.includes(' ') && tokens.some((w) => near(w, p))) n += 1; }
    return { it, n };
  }).filter((h) => h.n > 0).sort((a, b) => b.n - a.n).slice(0, 4);
  const catW: Record<string, number> = {};
  hits.forEach((h, i) => { catW[h.it.cat] = 14 - i * 3 + Math.min(h.n, 4); });
  const scored: Pick[] = tools.map((t) => {
    const tt = toolText(t);
    const catB = Math.max(0, ...t.cats.map((c) => catW[c] || 0)) + (catW[t.cat] ? 3 : 0);
    let m = 0;
    for (const w of tokens) { if (tt.includes(w)) m++; else if (w.length >= 5 && wordsOf(t).some((x) => near(w, x))) m += 0.6; }
    const named = norm(t.name).length > 2 && q.includes(norm(t.name));
    let s = catB + Math.min(m, 3) * 3 + (named ? 8 : 0);
    // with a clear job in the question, a tool must belong to that job or be named or match several words
    if (hits.length ? !(catB > 0 || named || m >= 2) : s < 3) return { t, score: 0, why: '' };
    if (t.top) s += 3; if (t.fresh) s += 0.5;
    { const fl = freeOf(t.id); if (fl && !wantsPaid) s += fl.s === 'free' ? 2.5 : fl.s === 'limited' ? 1 : fl.s === 'paid' ? -4 : 0; }
    if (t.paid) s += wantsPaid ? 3 : -7;
    else if (t.free) s += wantsPaid ? 0 : wantsFree ? 3 : 1.5;
    else if (wantsFree) s -= 1;
    return { t, score: s, why: '' };
  }).filter((p) => p.score > 3).sort((a, b) => b.score - a.score || a.t.id - b.t.id);
  const mk = (p: Pick): Pick => {
    const fl = freeOf(p.t.id); const badge = fl && fl.s !== 'unk' ? (fl.s === 'free' ? 'مجاني ✓ اتأكدنا' : fl.s === 'limited' ? 'مجاني بحدود ✓ اتأكدنا' : 'مدفوع ✓ اتأكدنا') : p.t.paid ? 'مدفوع' : p.t.free ? 'مجاني بالكامل' : 'مجاني بحدود';
    return { ...p, why: `${catAr(p.t.cat)} · ${badge}. ${p.t.desc}` };
  };
  const top = scored.slice(0, 7).map(mk);
  const steps: Rec['steps'] = [];
  if (hits.length > 1) for (const h of hits) {
    const best = scored.find((p) => p.t.cats.includes(h.it.cat));
    if (best) steps.push({ label: h.it.label, t: best.t });
  }
  return { understood: hits.map((h) => h.it.label), understoodCats: hits.map((h) => h.it.cat), best: top[0] || null, alts: top.slice(1, 7), steps, wantsPaid, wantsFree, empty: top.length === 0 };
}

export const EXAMPLES = [
  'عايز أعمل شعار لمحل قهوة وأعرضه على كوب',
  'عندي صورة مش واضحة وعايز أكبرها',
  'محتاج خط عربي حلو لبوستر',
  'عايز أعمل فيديو ريلز قصير',
  'محتاج أشيل خلفية صورة منتج',
  'عايز ألاقي أيقونات ببلاش',
];
