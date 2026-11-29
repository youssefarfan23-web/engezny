// Professions system (independent from tool categories).
// A profession has: its own id, names, and the ORDER of tool categories that matter most to it.
// A tool can belong to many professions (many-to-many): derived from its categories by the table below,
// plus manual overrides (EXTRA / REMOVE) by tool id.
import type { Tool } from './tools';

export type Prof = { id: string; ar: string; en: string; cats: string[] };

export const profs: Prof[] = [
  { id: 'graphic', ar: 'مصمم جرافيك', en: 'Graphic Designer', cats: ['imagegen', 'fonts', 'colors', 'mockups', 'stock', 'bgremove', 'upscale', 'icons', 'logo', 'print', 'inspo', 'ai', 'imageedit', 'software', 'textures', 'templates', 'plugins'] },
  { id: 'video', ar: 'مونتير / فيديو إيديتور', en: 'Video Editor', cats: ['subtitles', 'video', 'audio', 'stock', 'ai', 'upscale', 'templates', 'plugins', 'software', 'inspo'] },
  { id: 'creator', ar: 'صانع محتوى', en: 'Content Creator', cats: ['thumbs', 'writing', 'subtitles', 'scheduling', 'ai', 'video', 'imagegen', 'imageedit', 'audio', 'templates', 'stock', 'productivity', 'inspo'] },
  { id: 'photo', ar: 'مصور فوتوغرافي', en: 'Photographer', cats: ['imageedit', 'bgremove', 'upscale', 'ai', 'plugins', 'software', 'colors', 'inspo', 'stock'] },
  { id: 'mediabuyer', ar: 'ميديا باير', en: 'Media Buyer', cats: ['adspy', 'analytics', 'landing', 'seo', 'writing', 'ai', 'templates', 'imagegen', 'video', 'inspo', 'productivity', 'imageedit', 'stock'] },
  { id: 'copywriter', ar: 'كوبي رايتر', en: 'Copywriter', cats: ['writing', 'seo', 'ai', 'productivity', 'learn', 'inspo', 'templates'] },
  { id: 'motion', ar: 'موشن جرافيك', en: 'Motion Graphic Designer', cats: ['video', 'software', 'plugins', 'audio', 'icons', 'three', 'templates', 'inspo', 'stock'] },
  { id: 'uiux', ar: 'مصمم واجهات وتجربة مستخدم', en: 'UI/UX Designer', cats: ['landing', 'software', 'icons', 'fonts', 'colors', 'inspo', 'mockups', 'plugins', 'templates', 'ai', 'learn'] },
  { id: 'social', ar: 'متخصص سوشيال ميديا', en: 'Social Media Specialist', cats: ['scheduling', 'thumbs', 'subtitles', 'templates', 'video', 'imagegen', 'imageedit', 'ai', 'stock', 'audio', 'productivity', 'inspo'] },
  { id: 'illustrator', ar: 'رسام / إليستريتور', en: 'Illustrator', cats: ['software', 'icons', 'colors', 'textures', 'plugins', 'ai', 'inspo', 'fonts', 'imageedit'] },
  { id: 'three', ar: 'مصمم ثلاثي الأبعاد', en: '3D Designer', cats: ['three', 'textures', 'software', 'plugins', 'ai', 'inspo', 'mockups', 'video'] },
  { id: 'videographer', ar: 'مصور فيديو', en: 'Videographer', cats: ['subtitles', 'video', 'audio', 'upscale', 'stock', 'software', 'plugins', 'ai'] },
  { id: 'marketing', ar: 'مسوّق رقمي', en: 'Digital Marketer', cats: ['seo', 'analytics', 'adspy', 'landing', 'scheduling', 'writing', 'ai', 'productivity', 'templates', 'learn', 'imagegen', 'video', 'inspo'] },
  { id: 'podcast', ar: 'بودكاستر', en: 'Podcaster', cats: ['voice', 'subtitles', 'audio', 'ai', 'video', 'productivity', 'templates'] },
  { id: 'print', ar: 'مصمم مطبوعات', en: 'Print Designer', cats: ['print', 'mockups', 'fonts', 'colors', 'logo', 'templates', 'icons', 'software', 'stock', 'textures'] },
  { id: 'streamer', ar: 'ستريمر', en: 'Streamer', cats: ['streaming', 'thumbs', 'video', 'audio', 'templates', 'imagegen', 'ai', 'logo', 'icons', 'software'] },
  { id: 'cinematographer', ar: 'مدير تصوير سينمائي', en: 'Cinematographer', cats: ['video','colors','upscale','audio','software','plugins','stock','inspo','ai'] },
  { id: 'youtube', ar: 'يوتيوبر', en: 'YouTube Creator', cats: ['thumbs','video','subtitles','seo','audio','ai','writing','analytics','imagegen','templates','stock'] },
  { id: 'tiktok', ar: 'صانع تيك توك', en: 'TikTok Creator', cats: ['video','subtitles','audio','scheduling','thumbs','ai','templates','stock','imageedit'] },
  { id: 'reels', ar: 'صانع ريلز', en: 'Reels Creator', cats: ['video','subtitles','audio','scheduling','templates','ai','thumbs','stock','imageedit'] },
  { id: 'voiceover', ar: 'فويس أوفر', en: 'Voice Over Artist', cats: ['voice','audio','subtitles','ai','video','productivity','templates'] },
  { id: 'performance', ar: 'أخصائي أداء إعلاني', en: 'Performance Marketer', cats: ['analytics','adspy','landing','seo','ai','writing','templates','productivity','imagegen','video','inspo'] },
  { id: 'seo', ar: 'أخصائي SEO', en: 'SEO Specialist', cats: ['seo','analytics','writing','landing','ai','productivity','learn','templates'] },
  { id: 'marketingspec', ar: 'أخصائي تسويق', en: 'Marketing Specialist', cats: ['scheduling','analytics','seo','writing','adspy','landing','ai','templates','imagegen','video','productivity','learn'] },
  { id: 'contentwriter', ar: 'كاتب محتوى', en: 'Content Writer', cats: ['writing','seo','ai','productivity','learn','inspo','templates','scheduling'] },
  { id: 'scriptwriter', ar: 'كاتب سيناريو', en: 'Scriptwriter', cats: ['writing','ai','subtitles','productivity','learn','inspo','templates','voice'] },
  { id: 'seowriter', ar: 'كاتب محتوى SEO', en: 'SEO Writer', cats: ['seo','writing','ai','analytics','productivity','learn','templates'] },
  { id: 'creativewriter', ar: 'كاتب إبداعي', en: 'Creative Writer', cats: ['writing','ai','inspo','productivity','learn','imagegen','templates'] },
  { id: 'webdesigner', ar: 'مصمم مواقع', en: 'Web Designer', cats: ['landing','software','icons','fonts','colors','mockups','inspo','templates','plugins','stock','ai','imageedit'] },
  { id: 'webdev', ar: 'مطور ويب', en: 'Web Developer', cats: ['landing','icons','fonts','colors','software','plugins','ai','learn','productivity','analytics','templates'] },
  { id: 'creativedev', ar: 'مطور إبداعي', en: 'Creative Developer', cats: ['three','software','plugins','textures','ai','learn','inspo','icons','landing','video'] },
  { id: 'aicreator', ar: 'صانع محتوى بالذكاء الاصطناعي', en: 'AI Creator', cats: ['ai','imagegen','video','voice','audio','upscale','imageedit','writing','bgremove','subtitles','inspo'] },
  { id: 'aionly', ar: 'مش شغال في المجال (بستفيد من الذكاء الاصطناعي بس)', en: 'Not in the field (here for AI only)', cats: [] },
  { id: 'productdesigner', ar: 'مصمم منتجات', en: 'Product Designer', cats: ['software','landing','icons','fonts','colors','mockups','inspo','plugins','learn','templates','ai','three','analytics'] },
];

export const AI_ONLY = 'aionly';
export type PGroup = { id: string; ar: string; en: string; icon: string; ids: string[] };
export const pgroups: PGroup[] = [
  { id: 'design', ar: 'التصميم', en: 'Design', icon: 'imagegen', ids: ['graphic', 'uiux', 'illustrator', 'motion', 'three', 'print'] },
  { id: 'videophoto', ar: 'الفيديو والتصوير', en: 'Video & Photography', icon: 'video', ids: ['video', 'photo', 'videographer', 'cinematographer'] },
  { id: 'creation', ar: 'صناعة المحتوى', en: 'Content Creation', icon: 'audio', ids: ['creator', 'youtube', 'tiktok', 'reels', 'streamer', 'podcast', 'voiceover'] },
  { id: 'marketing', ar: 'التسويق والإعلانات', en: 'Marketing & Advertising', icon: 'adspy', ids: ['mediabuyer', 'marketing', 'social', 'seo', 'marketingspec', 'performance'] },
  { id: 'writing', ar: 'الكتابة', en: 'Writing', icon: 'writing', ids: ['copywriter', 'contentwriter', 'scriptwriter', 'seowriter', 'creativewriter'] },
  { id: 'tech', ar: 'الرقمي والتقنية', en: 'Digital & Technology', icon: 'software', ids: ['webdesigner', 'webdev', 'creativedev', 'aicreator', 'productdesigner'] },
  { id: 'other', ar: 'أخرى', en: 'Other', icon: 'ai', ids: ['aionly'] },
];

export const profById: Record<string, Prof> = Object.fromEntries(profs.map(p => [p.id, p]));

// Professions of a tool: any profession that lists one of the tool's categories in its top group.
// The "top group" is the first 8 categories of the profession (strong relevance), so a tool is not
// attached to a profession just because it sits in a broad category like "paid".
const STRONG = 8;
export function profsOf(t: Tool): string[] {
  // Professions set by hand in the admin panel win over the automatic category-based ones.
  if (Array.isArray(t.profs) && t.profs.length) return t.profs.filter((id) => !!profById[id]);
  const out: string[] = [];
  for (const p of profs) if (t.cats.some(c => p.cats.indexOf(c) > -1 && p.cats.indexOf(c) < STRONG)) out.push(p.id);
  return out;
}

// Order categories for the user's selected professions (smart ordering, never hiding):
// categories important to the chosen professions come first, the rest keep their normal order after them.
export function orderCats<T extends { id: string }>(all: T[], selected: string[]): T[] {
  if (!selected.length) return all;
  const score: Record<string, number> = {};
  for (const id of selected) {
    const p = profById[id]; if (!p) continue;
    p.cats.forEach((c, i) => { score[c] = (score[c] || 0) + (p.cats.length - i); });
  }
  const base = new Map(all.map((c, i) => [c.id, i]));
  return [...all].sort((a, b) => (score[b.id] || 0) - (score[a.id] || 0) || (base.get(a.id)! - base.get(b.id)!));
}

// "Tools for you": tools matching at least one selected profession, ranked by how many professions match,
// then top flag, then most recently added.
export function toolsFor(all: Tool[], selected: string[]): Tool[] {
  if (!selected.length) return [];
  const rank = (t: Tool) => {
    const ps = profsOf(t); const n = selected.filter(s => ps.indexOf(s) > -1).length;
    return n ? n * 10 + (t.top ? 3 : 0) + (t.fresh ? 1 : 0) : 0;
  };
  return all.map(t => [t, rank(t)] as [Tool, number]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).map(x => x[0]);
}

// Greeting nicknames per profession (Arabic + English). Used when the user picked professions and
// the greeting is in "random" mode. Several professions: the pools are combined, plus a "A & B" combo.
export const NICKS: Record<string, { ar: string[]; en: string[]; noun: [string, string] }> = {
  graphic: { ar: ['يا ملك البيكسل', 'يا وحش التصميم', 'يا ساحر الألوان', 'يا فنان الجرافيك', 'يا عبقري البكسل', 'يا كبير المصممين'], en: ['pixel king', 'design beast', 'color wizard', 'graphics master'], noun: ['مصمم', 'designer'] },
  video: { ar: ['يا ملك المونتاج', 'يا ساحر الكَتّ', 'يا مايسترو التايم لاين', 'يا وحش المونتاج', 'يا صاحب اللقطة', 'يا سيد الفريمات'], en: ['cut king', 'timeline maestro', 'edit wizard', 'frame master'], noun: ['مونتير', 'editor'] },
  creator: { ar: ['يا صانع الترند', 'يا نجم المحتوى', 'يا ملك المحتوى', 'يا مبدع السوشيال', 'يا صانع الأفكار', 'يا نجم الشاشة'], en: ['trend maker', 'content star', 'idea machine', 'creator king'], noun: ['صانع محتوى', 'creator'] },
  photo: { ar: ['يا صاحب العين الذهبية', 'يا فنان العدسة', 'يا صياد اللقطات', 'يا ملك الإضاءة', 'يا سيد الفوكس'], en: ['lens master', 'golden eye', 'shot hunter', 'light king'], noun: ['مصور', 'photographer'] },
  mediabuyer: { ar: ['يا صاحب ROAS العالي', 'يا ملك الإعلانات', 'يا صائد الكونفرجن', 'يا سيد الحملات', 'يا خبير الميزانيات', 'يا وحش الـ CPA'], en: ['ROAS hero', 'ads king', 'conversion hunter', 'campaign boss'], noun: ['ميديا باير', 'media buyer'] },
  copywriter: { ar: ['يا صاحب القلم الذهبي', 'يا ساحر الكلمات', 'يا ملك الكوبي', 'يا شاعر التسويق', 'يا سيد الهيدلاين', 'يا صانع الجمل'], en: ['word wizard', 'golden pen', 'copy king', 'headline hero'], noun: ['كاتب', 'writer'] },
  motion: { ar: ['يا ساحر الحركة', 'يا ملك الموشن', 'يا مهندس الأنيميشن', 'يا محرّك الأحلام', 'يا سيد الكي فريم'], en: ['motion wizard', 'keyframe king', 'animation master', 'movement maker'], noun: ['موشن ديزاينر', 'motion designer'] },
  uiux: { ar: ['يا مهندس التجربة', 'يا ملك الواجهات', 'يا سيد اليوزر فلو', 'يا ساحر الـ UI', 'يا صاحب الذوق الرفيع'], en: ['UX wizard', 'interface king', 'flow master', 'pixel-perfect pro'], noun: ['مصمم واجهات', 'UI/UX designer'] },
  social: { ar: ['يا ملك السوشيال', 'يا سيد الإنجيجمنت', 'يا صانع الريتش', 'يا نجم الفيد', 'يا خبير الترند'], en: ['social king', 'engagement boss', 'reach maker', 'feed star'], noun: ['سوشيال ميديا', 'social pro'] },
  illustrator: { ar: ['يا فنان الريشة', 'يا ملك الرسم', 'يا صاحب الخط الساحر', 'يا رسّام الأحلام', 'يا سيد الإلهام'], en: ['brush master', 'drawing king', 'line wizard', 'dream drawer'], noun: ['رسام', 'illustrator'] },
  three: { ar: ['يا ملك الثري دي', 'يا نحّات البكسل', 'يا ساحر المجسمات', 'يا مهندس الأبعاد', 'يا سيد الرندر'], en: ['3D king', 'render master', 'mesh wizard', 'dimension builder'], noun: ['مصمم 3D', '3D artist'] },
  videographer: { ar: ['يا صاحب الكاميرا الذهبية', 'يا ملك اللقطات', 'يا سيد الكادر', 'يا صائد المشاهد', 'يا مخرج المستقبل'], en: ['camera king', 'frame master', 'scene hunter', 'shot boss'], noun: ['مصور فيديو', 'videographer'] },
  marketing: { ar: ['يا ملك التسويق', 'يا صائد الكلمات المفتاحية', 'يا سيد الـ SEO', 'يا عبقري النمو', 'يا خبير الظهور'], en: ['growth wizard', 'SEO boss', 'marketing king', 'rank hunter'], noun: ['مسوّق', 'marketer'] },
  podcast: { ar: ['يا صاحب الصوت الذهبي', 'يا ملك الميكروفون', 'يا سيد الحكي', 'يا صوت الإبداع', 'يا نجم الأستوديو'], en: ['golden voice', 'mic master', 'storyteller', 'studio star'], noun: ['صاحب صوت', 'voice pro'] },
  print: { ar: ['يا سيد الطباعة', 'يا ملك الـ CMYK', 'يا صاحب اللمسة الأخيرة', 'يا خبير الخامات', 'يا فنان الورق'], en: ['print boss', 'CMYK king', 'paper master', 'press pro'], noun: ['مصمم مطبوعات', 'print designer'] },
  streamer: { ar: ['يا ملك البث', 'يا نجم اللايف', 'يا سيد الستريم', 'يا بطل الجيمنج', 'يا صاحب الجمهور'], en: ['stream king', 'live star', 'gaming hero', 'chat boss'], noun: ['ستريمر', 'streamer'] },
  cinematographer: { ar: ['يا سيد الكادر', 'يا فنان الإضاءة', 'يا صاحب العين السينمائية'], en: ['frame master', 'cinema eye', 'light artist'], noun: ['مدير تصوير', 'cinematographer'] },
  youtube: { ar: ['يا نجم اليوتيوب', 'يا ملك الفيديوهات', 'يا صاحب القناة'], en: ['YouTube star', 'channel boss', 'video king'], noun: ['يوتيوبر', 'YouTuber'] },
  tiktok: { ar: ['يا ملك التيك توك', 'يا صانع الفيرال', 'يا نجم الترند'], en: ['TikTok king', 'viral maker', 'trend star'], noun: ['صانع تيك توك', 'TikToker'] },
  reels: { ar: ['يا ملك الريلز', 'يا صانع الفيرال', 'يا نجم الإنستا'], en: ['reels king', 'viral maker', 'insta star'], noun: ['صانع ريلز', 'reels creator'] },
  voiceover: { ar: ['يا صاحب الصوت الذهبي', 'يا ملك الفويس', 'يا سيد النبرة'], en: ['golden voice', 'voice king', 'tone master'], noun: ['فويس أوفر', 'voice artist'] },
  performance: { ar: ['يا صاحب الـ ROAS', 'يا صائد الكونفرجن', 'يا وحش الأداء'], en: ['ROAS hero', 'conversion hunter', 'performance beast'], noun: ['أخصائي أداء', 'performance marketer'] },
  seo: { ar: ['يا سيد الـ SEO', 'يا صائد الكلمات المفتاحية', 'يا ملك الترتيب'], en: ['SEO boss', 'keyword hunter', 'rank king'], noun: ['أخصائي SEO', 'SEO pro'] },
  marketingspec: { ar: ['يا ملك التسويق', 'يا عبقري النمو', 'يا خبير الحملات'], en: ['marketing king', 'growth wizard', 'campaign pro'], noun: ['مسوّق', 'marketer'] },
  contentwriter: { ar: ['يا ساحر الكلمات', 'يا صاحب القلم', 'يا ملك المحتوى'], en: ['word wizard', 'pen master', 'content king'], noun: ['كاتب', 'writer'] },
  scriptwriter: { ar: ['يا صانع الحكايات', 'يا سيد السيناريو', 'يا صاحب الحبكة'], en: ['story maker', 'script master', 'plot hero'], noun: ['كاتب سيناريو', 'scriptwriter'] },
  seowriter: { ar: ['يا كاتب الصفحة الأولى', 'يا سيد الكلمات المفتاحية', 'يا صاحب المقال'], en: ['page-one writer', 'keyword master', 'article pro'], noun: ['كاتب SEO', 'SEO writer'] },
  creativewriter: { ar: ['يا شاعر الكلمات', 'يا صاحب الخيال', 'يا ساحر الحكاية'], en: ['word poet', 'dream weaver', 'story wizard'], noun: ['كاتب', 'writer'] },
  webdesigner: { ar: ['يا ملك المواقع', 'يا مهندس الواجهات', 'يا سيد الصفحات'], en: ['site king', 'layout wizard', 'page master'], noun: ['مصمم مواقع', 'web designer'] },
  webdev: { ar: ['يا وحش الكود', 'يا ملك الفرونت', 'يا سيد الـ Bug'], en: ['code beast', 'frontend king', 'bug slayer'], noun: ['مطور', 'developer'] },
  creativedev: { ar: ['يا ساحر الكود', 'يا فنان البرمجة', 'يا صانع التجارب'], en: ['code wizard', 'creative coder', 'experience maker'], noun: ['مطور إبداعي', 'creative dev'] },
  aionly: { ar: ['يا مستكشف الذكاء الاصطناعي', 'يا صديق الـ AI', 'يا فضولي التقنية'], en: ['AI explorer', 'AI friend', 'curious mind'], noun: ['مستكشف AI', 'AI explorer'] },
  aicreator: { ar: ['يا ملك الـ AI', 'يا ساحر البرومبت', 'يا صانع المستقبل'], en: ['AI king', 'prompt wizard', 'future maker'], noun: ['صانع AI', 'AI creator'] },
  productdesigner: { ar: ['يا مصمم المنتجات', 'يا سيد التجربة', 'يا صاحب الفكرة'], en: ['product mind', 'experience master', 'idea owner'], noun: ['مصمم منتجات', 'product designer'] },
};

export function nickPool(selected: string[], lang: 'ar' | 'en'): string[] | null {
  const ids = selected.filter((x) => NICKS[x]);
  if (!ids.length) return null;
  const pool: string[] = [];
  for (const id of ids) pool.push(...NICKS[id][lang]);
  if (ids.length >= 2) {
    const a = NICKS[ids[0]].noun, b = NICKS[ids[1]].noun;
    pool.push(lang === 'ar' ? 'يا ' + a[0] + ' و' + b[0] + ' في نفس الوقت' : a[1] + ' & ' + b[1] + ' in one');
  }
  return pool;
}
