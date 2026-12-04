import { emit } from './track';
// Prompt generator page. Privacy by design: everything lives in React state only. No storage, no cookies, no history, nothing is cached.
import { searchList } from './search';
import { ToolLogo } from './logo';
import { readAttachment, AttErr, LIMITS, type Att } from './attach';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { tools, type Tool } from './tools';
import { content } from './overlay';
import { getCurrentLang } from './i18n';

type Kind = 'image' | 'video' | 'audio' | 'writing' | 'code' | 'study' | 'chat' | 'design' | 'web' | 'other';
const ELIG = new Set(['ai', 'imagegen', 'imageedit', 'upscale', 'bgremove', 'video', 'audio', 'voice', 'writing', 'thumbs', 'logo', 'three', 'landing', 'subtitles', 'streaming']);
const AI_RE = /\bai\b|a\.i|ذكاء|gpt|llm|copilot|generat|توليد|prompt/i;
const kindOf = (t: Tool): Kind => {
  const c = t.cats && t.cats.length ? t.cats : [t.cat];
  if (c.includes('ai')) return /cod|cursor|replit|bolt|lovable|v0|dev/i.test(t.name + ' ' + t.kw) ? 'code' : 'chat';
  if (c.includes('code')) return 'code';
  if (c.includes('study')) return 'study';
  if (c.some((x) => ['imagegen', 'imageedit', 'upscale', 'bgremove', 'thumbs'].includes(x))) return 'image';
  if (c.some((x) => ['video', 'streaming'].includes(x))) return 'video';
  if (c.some((x) => ['audio', 'voice', 'subtitles'].includes(x))) return 'audio';
  if (c.includes('writing')) return 'writing';
  if (c.some((x) => ['logo', 'three'].includes(x))) return 'design';
  if (c.includes('landing')) return 'web';
  return /cod|dev/i.test(t.name + ' ' + t.kw) ? 'code' : 'chat';
};
// Coding and study categories also hold hosting, docs and flashcard apps that are not prompt targets, so only the AI tools in them count.
const AI_AREAS = new Set(['code', 'study']);
const isTarget = (t: Tool): boolean => { const c = t.cats && t.cats.length ? t.cats : [t.cat]; return c.some((x) => ELIG.has(x)) || AI_RE.test(t.name + ' ' + t.kw) || (c.some((x) => AI_AREAS.has(x)) && AI_RE.test(t.name + ' ' + t.kw + ' ' + t.desc)); };
export const promptTargets = (excluded: number[] = []): { t: Tool; kind: Kind }[] =>
  tools.filter((t) => !excluded.includes(t.id) && isTarget(t)).map((t) => ({ t, kind: kindOf(t) }));

const S: Record<string, Record<string, string>> = {
  ar: { leftL: 'المتبقي النهارده', leftPhrase: 'متبقي لك من إنشاء البرومبت', renew24: 'بيتجدد كل 24 ساعة', of: 'من', dailyNote: 'الحد اليومي {n} برومبتات لكل شخص. العداد بييجي من السيرفر، وبيتجدد بعد 24 ساعة من أول برومبت بتعمله (مش الساعة 12).', resetIn: 'بيتجدد بعد', hr: 'ساعة', mn: 'دقيقة', quota: 'رصيد الذكاء الاصطناعي المجاني بتاع الموقع خلص دلوقتي. بيرجع تلقائي، وممكن ياخد لحد 24 ساعة من أول استخدام. جرّب تاني بعد شوية.', dayCap: 'وصلت للحد اليومي لعدد البرومبتات. العداد فوق بيوريك هيتجدد بعد قد إيه.', attT: 'إضافة صور / ملفات / فيديو (اختياري)', attB: 'إرفاق', attHint: 'اختياري. بتتقرا على جهازك، والمحتوى بيتبعت للذكاء الاصطناعي عشان يحلله بس ومش بيتحفظ. الفيديو بيتحلل من لقطات منه من غير صوت.', attRm: 'شيل', attRead: 'بقرا الملف...', attOff: 'الإرفاق مقفول حاليا.', attMax: 'أقصى عدد 5 مرفقات.', attSize: 'الملف كبير أوي.', attType: 'نوع الملف ده مش مدعوم. المدعوم: صور، فيديو، PDF، DOCX، ونصوص (txt, md, csv, json, كود).', attDec: 'مقدرتش أقرا الملف ده.', attEmpty: 'الملف مفيهوش نص أقدر أقراه.', attPwd: 'الملف محمي بباسورد.', attLib: 'مقدرتش أحمّل قارئ الـ PDF. جرب تاني.', attCut: 'اتقرا جزء من الملف بس.', attScan: 'PDF مصوّر: هتتحلل أول 3 صفحات كصور.', attFrames: 'لقطات من الفيديو', attNoVis: 'مقدرتش أحلل الصور دلوقتي. جرب من غير المرفقات.', attNoVisBtn: 'جرب من غير مرفقات', attTooBig: 'المرفقات كبيرة. شيل حاجة وجرب تاني.', attBlocked: 'الإرفاق مقفول من الإدارة.', title: 'برومبت', sub: 'اكتب فكرتك بطريقتك، وحدد أداة الذكاء الاصطناعي اللي هتستخدمها، وسيب إنجزني يحولها لبرومبت احترافي جاهز للاستخدام.', which: 'هتستخدم البرومبت على أنهي أداة؟', pick: 'اختار الأداة', search: 'دور على أداة بالاسم', none: 'مفيش أداة بالاسم ده', what: 'عايز تعمل إيه؟', ph: 'اكتب فكرتك هنا بكل بساطة، سواء عايز تصمم صورة، تكتب محتوى، تعمل فيديو، تلخّص محاضرة، تذاكر، تكتب أو تصلّح كود، أو أي حاجة تانية...', go: 'إنشاء البرومبت', busy: 'بنجهز البرومبت…', privacy: 'خصوصيتك مهمة — إنجزني مش بيحفظ البرومبتات اللي بتنشئها. بمجرد مسح المطلوب، البرومبت مش هتقدر ترجعله من الموقع.', ready: 'البرومبت جاهز', forTool: 'للأداة', copy: 'نسخ البرومبت', copied: 'تم نسخ البرومبت', copyFail: 'مقدرناش ننسخ تلقائي. حدد النص وانسخه بإيدك.', again: 'إنشاء برومبت جديد', improve: 'أعد صياغة النص ده (نسخة أحسن)', err: 'معرفناش نجهز البرومبت دلوقتي. جرب تاني.', limit: 'عملت طلبات كتير في وقت قصير. استنى شوية وجرب تاني.', retry: 'جرب تاني', lang: 'لغة البرومبت', auto: 'تلقائي', ar: 'عربي', en: 'English', langHint: 'تلقائي: الإنجليزي لأدوات الصور والفيديو، وبلغتك لباقي الأدوات.', back: '→ الرئيسية', edit: 'تقدر تعدل النص قبل ما تنسخه. زرار إعادة الصياغة بيحسّن النص الحالي نفسه (بنفس طلبك وتعديلاتك).', disabled: 'أداة برومبت متوقفة مؤقتًا.', short: 'اكتب المطلوب الأول (3 حروف على الأقل).', pickFirst: 'اختار الأداة الأول.', note: 'الذكاء الاصطناعي ممكن يغلط أو يضعف في العربي، راجع البرومبت قبل ما تستخدمه.', shortcutT: 'برومبت', shortcutD: 'حوّل فكرتك إلى برومبت احترافي مناسب لأي أداة ذكاء اصطناعي، واحصل على أفضل نتيجة من مجرد وصف بسيط.', count: 'أداة' },
  en: { leftL: 'Left today', leftPhrase: 'prompts left for you to create', renew24: 'Renews every 24 hours', of: 'of', dailyNote: 'Daily limit: {n} prompts per person. The counter comes from the server and resets 24 hours after your first prompt (not at midnight).', resetIn: 'Resets in', hr: 'h', mn: 'min', quota: 'The free AI allowance of this site is used up right now. It comes back on its own and can take up to 24 hours after it was first used. Please try again a bit later.', dayCap: 'You reached the daily prompt limit. The counter above shows when it resets.', attT: 'Add images / files / video (optional)', attB: 'Attach', attHint: 'Optional. Files are read on your device and their content is sent to the AI for analysis only, never saved. Video is analysed from a few frames, without sound.', attRm: 'Remove', attRead: 'Reading file...', attOff: 'Attachments are turned off.', attMax: 'Up to 5 attachments.', attSize: 'File is too large.', attType: 'This file type is not supported. Supported: images, video, PDF, DOCX and text (txt, md, csv, json, code).', attDec: 'Could not read this file.', attEmpty: 'No readable text in this file.', attPwd: 'This file is password protected.', attLib: 'Could not load the PDF reader. Try again.', attCut: 'Only part of the file was read.', attScan: 'Scanned PDF: first 3 pages are analysed as images.', attFrames: 'video frames', attNoVis: 'Could not analyse the images right now. Try without attachments.', attNoVisBtn: 'Try without attachments', attTooBig: 'Attachments are too large. Remove some and retry.', attBlocked: 'Attachments are turned off by the admin.', title: 'Prompt', sub: 'Write your idea your way, pick the AI tool you will use, and let Engezny turn it into a professional, ready-to-use prompt.', which: 'Which tool will you use the prompt on?', pick: 'Choose a tool', search: 'Search tools by name', none: 'No tool with that name', what: 'What do you want to make?', ph: 'Write your idea here in plain words: an image, content, a video, a lecture to summarize, study material, code to write or fix, or anything else...', go: 'Create prompt', busy: 'Preparing your prompt…', privacy: 'Your privacy matters. Engezny does not save the prompts you create. Once you clear the request, you cannot get the prompt back from the site.', ready: 'Your prompt is ready', forTool: 'For', copy: 'Copy prompt', copied: 'Prompt copied', copyFail: 'Could not copy automatically. Select the text and copy it.', again: 'New prompt', improve: 'Rewrite this prompt (better version)', err: 'Could not prepare the prompt right now. Try again.', limit: 'Too many requests in a short time. Wait a bit and try again.', retry: 'Try again', lang: 'Prompt language', auto: 'Auto', ar: 'Arabic', en: 'English', langHint: 'Auto: English for image and video tools, your own language for the rest.', back: '← Home', edit: 'You can edit the text before copying. Rewrite improves this current text itself (same request, your edits included).', disabled: 'The prompt tool is temporarily off.', short: 'Write your request first (3 characters at least).', pickFirst: 'Choose a tool first.', note: 'AI can make mistakes. Review the prompt before you use it.', shortcutT: 'Prompt', shortcutD: 'Turn your idea into a professional prompt for any AI tool and get the best result from a simple description.', count: 'tools' },
};
const L = () => (getCurrentLang() === 'ar' ? 'ar' : 'en');
const apiBase = (): string => (typeof window !== 'undefined' && (window as any).ENGEZNY_CONFIG?.CONTENT_URL) || '';
const cfg = (): any => { const p = (content && (content as any).site && (content as any).site.prompt) || {}; return p && typeof p === 'object' ? p : {}; };
const txt = (v: unknown, d: string, n = 400) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, n) : d);
export const promptOn = () => cfg().on !== false;
export const promptExcluded = (): number[] => (Array.isArray(cfg().excluded) ? cfg().excluded.filter((x: unknown) => typeof x === 'number') : []);
export const promptShortcutText = () => { const s = S[L()], c = cfg(); const ar = L() === 'ar'; return { t: txt(ar ? c.shortcutTitleAr : c.shortcutTitleEn, s.shortcutT, 60), d: txt(ar ? c.shortcutDescAr : c.shortcutDescEn, s.shortcutD, 260) }; };

function Pick({ items, value, onChange, s }: { items: { t: Tool; kind: Kind }[]; value: number | null; onChange: (id: number) => void; s: Record<string, string> }) {
  const [open, setOpen] = useState(false); const [q, setQ] = useState(''); const [hi, setHi] = useState(0);
  const box = useRef<HTMLDivElement>(null); const inp = useRef<HTMLInputElement>(null);
  const cur = items.find((x) => x.t.id === value);
  const list = useMemo(() => searchList(items, q, (x) => x.t.name, (x) => (x.t.desc || '') + ' ' + (x.t.descEn || ''), (x) => x.t.kw || '').slice(0, 400), [items, q]);
  useEffect(() => { if (!open) return; const f = (e: Event) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); }; document.addEventListener('pointerdown', f); return () => document.removeEventListener('pointerdown', f); }, [open]);
  useEffect(() => { if (open) setTimeout(() => inp.current?.focus(), 30); else setQ(''); }, [open]);
  useEffect(() => setHi(0), [q]);
  const choose = (id: number) => { onChange(id); setOpen(false); };
  return <div className="pg-pick" ref={box}>
    <button type="button" className="pg-pick-btn" aria-haspopup="listbox" aria-expanded={open} id="pg-tool" onClick={() => setOpen((o) => !o)}>
      {cur ? <><span className="pg-ab" aria-hidden="true">{cur.t.name.slice(0, 1).toUpperCase()}<ToolLogo url={cur.t.url} logo={cur.t.logo} /></span><b lang="en">{cur.t.name}</b></> : <span className="pg-ph">{s.pick}</span>}<i aria-hidden="true">▾</i>
    </button>
    {open && <div className="pg-pop">
      <input ref={inp} type="search" autoComplete="off" value={q} onChange={(e) => setQ(e.target.value)} placeholder={s.search} aria-label={s.search}
        onKeyDown={(e) => { if (e.key === 'ArrowDown') { e.preventDefault(); setHi((h) => Math.min(h + 1, list.length - 1)); } else if (e.key === 'ArrowUp') { e.preventDefault(); setHi((h) => Math.max(h - 1, 0)); } else if (e.key === 'Enter') { e.preventDefault(); if (list[hi]) choose(list[hi].t.id); } else if (e.key === 'Escape') setOpen(false); }} />
      <ul role="listbox" aria-label={s.which}>
        {list.length === 0 ? <li className="pg-none">{s.none}</li> : list.map((x, i) => <li key={x.t.id} role="option" aria-selected={x.t.id === value} className={i === hi ? 'is-hi' : ''} onMouseEnter={() => setHi(i)} onClick={() => choose(x.t.id)}><span className="pg-ab" aria-hidden="true">{x.t.name.slice(0, 1).toUpperCase()}<ToolLogo url={x.t.url} logo={x.t.logo} /></span><b lang="en">{x.t.name}</b></li>)}
      </ul>
    </div>}
  </div>;
}

export function PromptPage({ onBack }: { onBack: () => void }) {
  const s = S[L()]; const c = cfg(); const ar = L() === 'ar';
  const items = useMemo(() => promptTargets(promptExcluded()), []);
  const [toolId, setToolId] = useState<number | null>(null);
  const [req, setReq] = useState(''); const [outLang, setOutLang] = useState<'auto' | 'ar' | 'en'>('auto');
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [res, setRes] = useState<string | null>(null); const [dl, setDl] = useState<{ left: number; max: number; reset_in: number } | null>(null); const takeDl = (j: any) => { if (j && typeof j.left === 'number' && typeof j.max === 'number') setDl({ left: j.left, max: j.max, reset_in: Number(j.reset_in) || 0 }); }; useEffect(() => { let on = true; fetch(apiBase() + '/api/prompt-left', { cache: 'no-store' }).then((r) => r.json()).then((j) => { if (on && j && j.ok) takeDl(j); }).catch(() => {}); return () => { on = false; }; }, []); const langNow = L(); useEffect(() => { setErr(''); }, [langNow]); const [resTool, setResTool] = useState('');
  const [toast, setToast] = useState('');
  const [atts, setAtts] = useState<Att[]>([]); const [attMsg, setAttMsg] = useState(''); const [attBusy, setAttBusy] = useState(false); const attId = useRef(0); const fileIn = useRef<HTMLInputElement>(null); const [drag, setDrag] = useState(false);
  const ac0 = (c.attachments && typeof c.attachments === 'object') ? c.attachments : {}; const attOn = ac0.on !== false; const allow = { images: ac0.images !== false, files: ac0.files !== false, videos: ac0.videos !== false && ac0.images !== false };
  const lock = useRef(false); const ctl = useRef<AbortController | null>(null); const tm = useRef(0); const area = useRef<HTMLTextAreaElement>(null);
  const clearAll = useCallback(() => { ctl.current?.abort(); setReq(''); setAtts([]); setAttMsg(''); setRes(null); setErr(''); setBusy(false); lock.current = false; }, []);
  useEffect(() => { const h = () => clearAll(); window.addEventListener('pagehide', h); return () => { window.removeEventListener('pagehide', h); ctl.current?.abort(); window.clearTimeout(tm.current); }; }, [clearAll]);
  const addFiles = async (list: FileList | File[] | null) => {
    const arr = Array.from(list || []); if (!arr.length) return; setAttMsg(''); setAttBusy(true); let cur = atts.slice();
    for (const f of arr) {
      if (cur.length >= LIMITS.files) { setAttMsg(s.attMax); break; }
      try { const a = await readAttachment(f, allow); a.id = ++attId.current; cur = [...cur, a]; setAtts(cur); if (a.note === 'cut') setAttMsg(f.name + ': ' + s.attCut); }
      catch (e) { const k = e instanceof AttErr ? e.code : 'decode'; const m: Record<string, string> = { size: s.attSize, type: s.attType, decode: s.attDec, empty: s.attEmpty, password: s.attPwd, pdflib: s.attLib, off: s.attOff }; setAttMsg(f.name + ': ' + (m[k] || s.attDec)); }
    }
    setAttBusy(false); if (fileIn.current) fileIn.current.value = '';
  };
  const run = async (mode: 'create' | 'improve') => {
    if (lock.current) return;
    const tool = items.find((x) => x.t.id === toolId);
    if (!tool) { setErr(s.pickFirst); document.getElementById('pg-tool')?.focus(); return; }
    if (req.trim().length < 3) { setErr(s.short); area.current?.focus(); return; }
    lock.current = true; setBusy(true); setErr('');
    const prev = mode === 'improve' && res ? res : '';
    const ac = new AbortController(); ctl.current = ac; const to = window.setTimeout(() => ac.abort(), 100000);
    try {
      emit('ft', 'prompt');
      const r = await fetch(apiBase() + '/api/prompt', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ attachments: atts.length ? { images: atts.flatMap((a) => a.images).slice(0, 6), docs: atts.filter((a) => a.text).map((a) => ({ name: a.name, text: a.text })) } : undefined, tool: { name: tool.t.name, desc: (tool.t.descEn || tool.t.desc || '').slice(0, 300), kind: tool.kind }, request: req.trim(), mode, previous: prev, outLang }), signal: ac.signal, cache: 'no-store', credentials: 'omit' });
      const j = await r.json().catch(() => null); takeDl(j); if (!r.ok && !(j && typeof j.left === 'number')) fetch(apiBase() + '/api/prompt-left', { cache: 'no-store' }).then((x) => x.json()).then((y) => { if (y && y.ok) takeDl(y); }).catch(() => {});
      if (r.status === 429 && j && j.error === 'daily_cap') setErr(s.dayCap); else if (r.status === 429) { const w = j && typeof j.retry_after === 'number' ? Math.max(1, Math.ceil(j.retry_after / 60)) : 0; setErr(s.limit + (w ? (L() === 'ar' ? ' (حوالي ' + w + ' دقيقة)' : ' (about ' + w + ' min)') : '')); } else if (r.status === 413) setErr(s.attTooBig); else if (r.status === 403 && j && j.error === 'attachments_off') setErr(s.attBlocked); else if (j && j.error === 'ai_quota') setErr(s.quota); else if (j && j.error === 'vision_failed') setErr(s.attNoVis); else if (!r.ok || !j || !j.ok || !j.prompt) setErr(s.err); else { setRes(String(j.prompt)); setResTool(tool.t.name); }
    } catch { if (!ac.signal.aborted || true) setErr(s.err); } finally { window.clearTimeout(to); lock.current = false; setBusy(false); }
  };
  const say = (m: string) => { setToast(m); window.clearTimeout(tm.current); tm.current = window.setTimeout(() => setToast(''), 2400); };
  const copy = async () => {
    const v = res || ''; if (!v) return;
    try { await navigator.clipboard.writeText(v); say(s.copied); } catch {
      const ta = document.getElementById('pg-out') as HTMLTextAreaElement | null;
      try { if (ta) { ta.focus(); ta.select(); if (document.execCommand('copy')) { say(s.copied); return; } } } catch { /* ignore */ }
      say(s.copyFail);
    }
  };
  if (!promptOn()) return <section className="eg-page pg"><button type="button" className="eg-back" onClick={onBack}>{s.back}</button><div className="eg-block-head"><h1>{s.title}</h1></div><p className="eg-note">{s.disabled}</p></section>;
  return <section className="eg-page pg">
    <button type="button" className="eg-back" onClick={onBack}>{s.back}</button>
    <div className="eg-block-head"><h1>{txt(ar ? c.pageTitleAr : c.pageTitleEn, s.title, 60)}</h1></div>
    <p className="pg-sub">{txt(ar ? c.pageSubAr : c.pageSubEn, s.sub, 300)}</p>
    <form className="pg-box" onSubmit={(e) => { e.preventDefault(); void run('create'); }} autoComplete="off">
      {dl && <div className={'pg-quota' + (dl.left === 0 ? ' is-zero' : '')} role="status" aria-live="polite" data-left={dl.left}><strong className="pg-q-n" aria-hidden="true">{dl.left}</strong><span className="pg-q-t"><b>{s.leftPhrase}</b><small>{s.renew24}{dl.reset_in > 0 ? ' · ' + s.resetIn + ' ' + (dl.reset_in >= 3600 ? Math.floor(dl.reset_in / 3600) + ' ' + s.hr : Math.max(1, Math.ceil(dl.reset_in / 60)) + ' ' + s.mn) : ''}</small></span><span className="eg-sr">{s.leftL}: {dl.left} {s.of} {dl.max}</span></div>}
      <label className="pg-l" htmlFor="pg-tool">{s.which} <small>({items.length} {s.count})</small></label>
      <Pick items={items} value={toolId} onChange={setToolId} s={s} />
      <label className="pg-l" htmlFor="pg-req">{s.what}</label>
      <textarea id="pg-req" ref={area} rows={5} maxLength={3000} value={req} onChange={(e) => setReq(e.target.value)} placeholder={s.ph} autoComplete="off" autoCorrect="off" spellCheck={false} />
      {attOn && <div className={'pg-att' + (drag ? ' drag' : '')} onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={(e) => { e.preventDefault(); setDrag(false); void addFiles(e.dataTransfer.files); }}>
        <div className="pg-att-h"><span className="pg-l">{s.attT}</span><button type="button" className="eg-btn pg-att-b" disabled={attBusy || atts.length >= LIMITS.files} onClick={() => fileIn.current?.click()}>{attBusy ? s.attRead : '+ ' + s.attB}</button></div>
        <input ref={fileIn} type="file" multiple hidden accept={[allow.images ? 'image/*' : '', allow.videos ? 'video/*' : '', allow.files ? '.pdf,.docx,.txt,.md,.csv,.json,.xml,.html,.js,.ts,.tsx,.py,.css,.sql,.yml,.yaml,.log' : ''].filter(Boolean).join(',')} onChange={(e) => void addFiles(e.target.files)} />
        {atts.length > 0 && <ul className="pg-att-l">{atts.map((a) => <li key={a.id}>{a.thumb ? <img src={a.thumb} alt="" /> : <b aria-hidden="true">{a.kind === 'pdf' ? 'PDF' : 'TXT'}</b>}<span title={a.name}>{a.name}{a.kind === 'video' ? ' (' + a.images.length + ' ' + s.attFrames + ')' : ''}{a.note === 'scan' ? ' - ' + s.attScan : ''}</span><button type="button" aria-label={s.attRm + ' ' + a.name} onClick={() => setAtts(atts.filter((x) => x.id !== a.id))}>×</button></li>)}</ul>}
        {attMsg && <div className="pg-err" role="alert"><span>{attMsg}</span></div>}
        <small className="pg-att-n">{s.attHint}</small>
      </div>}
      <p className="pg-priv" role="note"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5l-8-3Zm0 5a2 2 0 0 1 1 3.7V14h-2v-3.3A2 2 0 0 1 12 7Z" fill="currentColor" /></svg><span>{s.privacy}</span></p>
      <div className="pg-row">
        <div className="pg-lang" role="group" aria-label={s.lang}><span>{s.lang}:</span>{(['auto', 'ar', 'en'] as const).map((k) => <button type="button" key={k} aria-pressed={outLang === k} onClick={() => setOutLang(k)}>{s[k]}</button>)}</div>
        <button type="submit" className="eg-btn pg-go" disabled={busy} aria-busy={busy}>{busy ? s.busy : s.go}</button>
      </div>
      <p className="pg-hint">{s.langHint}</p>
      {busy && <div className="eg-ai-think" role="status"><i /><i /><i /><span>{s.busy}</span></div>}
      {err && <div className="pg-err" role="alert"><span>{err}</span><button type="button" className="eg-link" onClick={() => void run(res ? 'improve' : 'create')}>{s.retry}</button>{err === s.attNoVis && <button type="button" className="eg-link" onClick={() => { setAtts([]); setErr(''); }}>{s.attNoVisBtn}</button>}</div>}
    </form>
    {res !== null && <div className="pg-res" aria-live="polite">
      <div className="pg-res-h"><h2>{s.ready}</h2><span className="eg-pill">{s.forTool} <bdi lang="en">{resTool}</bdi></span></div>
      <textarea id="pg-out" className="pg-out" dir="auto" rows={10} value={res} onChange={(e) => setRes(e.target.value)} aria-label={s.ready} autoComplete="off" spellCheck={false} />
      <p className="pg-hint">{s.edit}</p>
      <div className="pg-acts">
        <button type="button" className="eg-btn" onClick={copy}>{s.copy}</button>
        <button type="button" className="eg-btn pg-sec" disabled={busy} onClick={() => void run('improve')}>{s.improve}</button>
        <button type="button" className="eg-btn pg-sec" onClick={() => { clearAll(); area.current?.focus(); }}>{s.again}</button>
      </div>
      <p className="eg-note">{s.note}</p>
    </div>}
    <div className="pg-toast" role="status" aria-live="polite">{toast}</div>
  </section>;
}
