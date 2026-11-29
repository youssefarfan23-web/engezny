import { useEffect } from 'react';
import { content as ovContent } from './overlay';

// Easter egg: repeated quick taps on the empty background pop up a small playful bubble.
const AR = [
  'أنا اكتشفت سر خطير.. إنجزني بيحبك 💜',
  'إنجزني بيحبك أكتر من حبّ الشاي للنعناع 🍵',
  'إنجزني بيحبك حتى وإنت بتدوس على الحيطة 😄',
  'لو الحب أدوات، إنجزني كان فتحلك محل كامل 🏪',
  'إنجزني بيحبك أكتر من حبّه للويكند 😎',
  'سر بيني وبينك: إنجزني بيتخيّلك وهو بيجمع الأدوات 🤫',
  'إنجزني بيحبك.. بس مش هيسلّفك فلوس 😅',
  'كل ما تدوس، قلب إنجزني بيدقّ دقتين زيادة 💓',
  'إنجزني بيحبك أكتر من حبّ المصري للعيش السخن 🥖',
  'حتى لو سبتنا وفتحت موقع تاني، إنجزني هيسامحك 🥹',
  'إنجزني ماسك الخلفية من الشوق، متدوسش جامد ♥',
  'إنجزني بيحبك زي ما بيحب الواي فاي القوي 📶',
  'لو كان إنجزني بيعرف يتكسف، كان احمر دلوقتي 😳',
  'إنجزني عامل لك مكان في قلبه، والمفضلة كمان ❤️',
  'الخلفية دي كلها حب.. بس لازق شوية 😂',
  'إنجزني بيحبك من غير شروط وأحكام 📜💜',
  'لو دوست كمان مرة، إنجزني هيعيّط من الفرحة 🥲',
  'إنجزني بيقولك: إنت أحلى حاجة حصلت للإنترنت ✨',
  'إنجزني بيحبك حتى لو مبتقراش التعليمات 😉',
  'حبّ إنجزني ليك مش محتاج اشتراك شهري 💸💜',
  'إنجزني بيحبك أكتر من حبّ القطة للكرتونة 🐈',
  'اتفضل قلب من إنجزني.. ومفيهوش ضريبة 💝',
  'إنجزني بيحبك أكتر من حبّ المدرس للواجب المتسلّم بدري 📚',
  'إنجزني شايفك من هنا.. ومبسوط بيك 👀💜',
  'إنجزني بيقولك: خد نفس، وبعدين كمّل شغلك يا فنان 🎨',
  'ده مش إعلان.. ده حب صافي من إنجزني 🫶',
  'إنجزني لو كان قهوة، كان هيبقى ظبط 12 الضهر ☕',
  'كل أداة هنا بتتمنالك التوفيق، وإنجزني أولهم 🌟',
  'إنجزني بيحبك أكتر من حبّ الواد لآخر قطعة بيتزا 🍕',
  'إنجزني معاك في الزحمة وفي الشغل وفي الإجازة 🚗💼',
  'اضغط براحة.. إنجزني حساس شوية 🥺',
  'إنجزني فخور بيك، من غير ما يعرف السبب 😂💜',
];
const EN = [
  'I just discovered a huge secret.. Engezny loves you 💜',
  'Engezny loves you more than tea loves mint 🍵',
  'Engezny loves you even when you poke the wall 😄',
  'If love were tools, Engezny would open a whole store for you 🏪',
  'Engezny loves you more than it loves the weekend 😎',
  'Between us: Engezny pictures you while collecting tools 🤫',
  'Engezny loves you.. but it will not lend you money 😅',
  'Every tap makes Engezny\'s heart skip two extra beats 💓',
  'Engezny loves you more than people love fresh bread 🥖',
  'Even if you open another site, Engezny will forgive you 🥹',
  'Engezny is holding the background out of longing, tap gently ♥',
  'Engezny loves you like it loves strong Wi-Fi 📶',
  'If Engezny could blush, it would be red right now 😳',
  'Engezny made room in its heart for you, and in favorites too ❤️',
  'This whole background is love.. just a bit clingy 😂',
  'Engezny loves you with no terms and conditions 📜💜',
  'Tap once more and Engezny will cry happy tears 🥲',
  'Engezny says: you are the best thing that happened to the internet ✨',
  'Engezny loves you even if you skip the instructions 😉',
  'Engezny\'s love needs no monthly subscription 💸💜',
  'Engezny loves you more than a cat loves a cardboard box 🐈',
  'Here, a heart from Engezny.. tax included 💝',
  'Engezny loves you more than a student loves an early-submitted assignment 📚',
  'Engezny can see you from here.. and it is happy 👀💜',
  'Engezny says: take a breath, then get back to it, artist 🎨',
  'This is not an ad.. it is pure love from Engezny 🫶',
  'If Engezny were a coffee, it would be perfectly brewed at noon ☕',
  'Every tool here wishes you luck, Engezny first 🌟',
  'Engezny loves you more than the last slice of pizza 🍕',
  'Engezny is with you in the rush, at work and on vacation 🚗💼',
  'Tap gently.. Engezny is a little sensitive 🥺',
  'Engezny is proud of you, without knowing why 😂💜',
];
export const EGG_LINES = { ar: AR, en: EN };

// Admin control (content key "egg"): on/off, own list of lines (replaces the built-in list), AI lines on/off.
const eggCfg = (): { on: boolean; ai: boolean; ar: string[] | null; en: string[] | null } => {
  const e = (ovContent as any)?.egg; const ok = (a: unknown) => (Array.isArray(a) ? a.filter((x) => typeof x === 'string' && x.length >= 8 && x.length <= 140) : []);
  if (!e || typeof e !== 'object') return { on: true, ai: true, ar: null, en: null };
  const ar = ok(e.ar), en = ok(e.en);
  return { on: e.on !== false, ai: e.ai !== false, ar: ar.length ? ar : null, en: en.length ? en : null };
};
const listFor = (ar: boolean) => { const c = eggCfg(); return (ar ? c.ar : c.en) || (ar ? AR : EN); };
const INTERACTIVE = 'a,button,input,select,textarea,label,summary,video,audio,canvas,[role],[tabindex],[contenteditable],.eg-modal,.eg-toast,.eg-egg';
function isEmptyBackground(t: EventTarget | null, app: HTMLElement): boolean {
  let el = t as HTMLElement | null;
  if (!el || !(el instanceof HTMLElement)) return false;
  if (el.closest(INTERACTIVE)) return false;
  if (el === document.body || el === document.documentElement) return true;
  for (let n: HTMLElement | null = el; n && n !== app && n !== document.body; n = n.parentElement) {
    if (n === el) {
      for (const c of Array.from(n.childNodes)) if (c.nodeType === 3 && (c.textContent || '').trim()) return false;
      if (n.tagName === 'IMG' || n.tagName === 'SVG' || n.tagName === 'svg' || n.tagName === 'PICTURE') return false;
    }
    if (n.tagName !== 'MAIN' && !/eg-shell|eg-root/.test(String(n.className)) && (n.textContent || '').trim() && n.getBoundingClientRect().height < 500) return false;
    const cs = getComputedStyle(n);
    const painted = (cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent') || cs.backgroundImage !== 'none' || cs.boxShadow !== 'none' || parseFloat(cs.borderTopWidth) > 0 || parseFloat(cs.borderBottomWidth) > 0 || cs.backdropFilter !== 'none' && cs.backdropFilter !== '';
    if (painted) return false;
  }
  return true;
}

export function Egg() {
  useEffect(() => {
    if (typeof document === 'undefined') return;
    let taps = 0, lastT = 0, shown = 0, timer = 0, bubble: HTMLElement | null = null;
    let sx = 0, sy = 0, st = 0, down = false;
    const app = () => document.querySelector('.eg-app') as HTMLElement | null;
    const KEY = 'engezny.egg.v2';
    type St = { shown: string[]; q: { ar: string[]; en: string[] } };
    const load = (): St => { try { const o = JSON.parse(localStorage.getItem(KEY) || ''); return { shown: Array.isArray(o.shown) ? o.shown.slice(-400) : [], q: { ar: Array.isArray(o.q?.ar) ? o.q.ar.slice(0, 24) : [], en: Array.isArray(o.q?.en) ? o.q.en.slice(0, 24) : [] } }; } catch { return { shown: [], q: { ar: [], en: [] } }; } };
    const save = (st: St) => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { /* ignore */ } };
    const h = (t: string) => { let x = 5381; for (let i = 0; i < t.length; i++) x = ((x << 5) + x + t.charCodeAt(i)) | 0; return String(x); };
    const clean = (t: unknown) => typeof t === 'string' && t.length >= 12 && t.length <= 100 && !/https?:|www\.|@|<|>|[\u0370-\u04ff\u0900-\u0fff\u3000-\u9fff\uac00-\ud7af]/.test(t);
    const api = () => ((window as any).ENGEZNY_CONFIG?.CONTENT_URL as string) || '';
    let fetching = false, lastFetch = 0;
    const refill = (ar: boolean) => {
      const base = api(); const now = Date.now();
      if (!base || fetching || now - lastFetch < 20000) return; fetching = true; lastFetch = now;
      const ctl = new AbortController(); const to = window.setTimeout(() => ctl.abort(), 9000);
      fetch(base + '/api/love', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ lang: ar ? 'ar' : 'en' }), signal: ctl.signal })
        .then((r) => r.json()).then((j) => {
          if (!j || !j.ok || !Array.isArray(j.lines)) return;
          const st = load(); const key = ar ? 'ar' : 'en'; const have = new Set([...st.shown, ...st.q[key].map(h)]);
          for (const l of j.lines) if (clean(l) && !have.has(h(l))) { st.q[key].push(l); have.add(h(l)); }
          save(st);
        }).catch(() => { /* fallback list is used */ }).finally(() => { window.clearTimeout(to); fetching = false; });
    };
    const pick = (ar: boolean) => {
      const st = load(); const key = ar ? 'ar' : 'en'; const seen = new Set(st.shown);
      let line = ''; let fresh = false;
      // real mix: when AI lines are waiting, about half the taps use one, the rest use the hand-written Egyptian lines
      const wantAI = eggCfg().ai && st.q[key].length > 0 && (nextAI.v = !nextAI.v);
      while (wantAI && st.q[key].length) { const c = st.q[key].shift() as string; if (!seen.has(h(c))) { line = c; fresh = true; break; } }
      if (!line) { const L = listFor(ar).filter((x) => !seen.has(h(x)) && x !== (L0.v)); const pool = L.length ? L : listFor(ar); line = pool[Math.floor(Math.random() * pool.length)]; }
      L0.v = line; st.shown.push(h(line)); save(st);
      if (eggCfg().ai && st.q[key].length < 4) refill(ar);
      return fresh ? line : line;
    };
    const L0 = { v: '' }; const nextAI = { v: false };
    const show = (x: number, y: number) => {
      const a = app(); if (!a) return;
      const ar = (a.getAttribute('lang') || 'ar') === 'ar';
      bubble?.remove(); window.clearTimeout(timer);
      const b = document.createElement('div'); b.className = 'eg-egg'; b.setAttribute('role', 'status'); b.setAttribute('aria-live', 'polite');
      b.dir = ar ? 'rtl' : 'ltr'; b.textContent = pick(ar); b.setAttribute('data-theme', a.getAttribute('data-theme') || 'light');
      document.body.appendChild(b); bubble = b;
      const w = b.offsetWidth, h = b.offsetHeight, vw = window.innerWidth, vh = window.innerHeight;
      const left = Math.max(10, Math.min(vw - w - 10, x - w / 2)); let top = y - h - 18; if (top < 10) top = Math.min(vh - h - 10, y + 22);
      b.style.left = left + 'px'; b.style.top = top + 'px';
      requestAnimationFrame(() => b.classList.add('is-on'));
      timer = window.setTimeout(() => { b.classList.remove('is-on'); window.setTimeout(() => { b.remove(); if (bubble === b) bubble = null; }, 260); }, 3000);
    };
    const onDown = (e: PointerEvent) => { if (e.pointerType === 'mouse' && e.button !== 0) return; down = true; sx = e.clientX; sy = e.clientY; st = Date.now(); };
    const onUp = (e: PointerEvent) => {
      if (!down) return; down = false;
      const a = app(); if (!a) return;
      if (Math.hypot(e.clientX - sx, e.clientY - sy) > 10 || Date.now() - st > 450) return;
      if (!eggCfg().on) return;
      if (!isEmptyBackground(e.target, a)) { taps = 0; return; }
      const now = Date.now();
      taps = now - lastT < 1300 ? taps + 1 : 1; lastT = now;
      if (taps === 2) { const ar0 = (a.getAttribute('lang') || 'ar') === 'ar'; if (eggCfg().ai && load().q[ar0 ? 'ar' : 'en'].length < 3) refill(ar0); }
      const need = shown === 0 ? 5 : 3;
      if (taps >= need) { taps = 0; shown++; show(e.clientX, e.clientY); }
    };
    document.addEventListener('pointerdown', onDown, { passive: true });
    document.addEventListener('pointerup', onUp, { passive: true });
    document.addEventListener('pointercancel', () => { down = false; }, { passive: true });
    return () => { document.removeEventListener('pointerdown', onDown); document.removeEventListener('pointerup', onUp); window.clearTimeout(timer); bubble?.remove(); };
  }, []);
  return null;
}
