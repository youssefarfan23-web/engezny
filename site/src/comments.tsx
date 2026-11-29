import React, { useCallback, useEffect, useRef, useState } from 'react';
import { getCurrentLang } from './i18n';
import { loadAuth } from './api';

// One shared feedback section for the whole site. Same list on every page (it lives above the footer, outside the page views).
type C = { id: number; name: string; text: string; member: number; pinned: number; ts: number; reply?: string | null; reply_ts?: number | null };
const base = (): string => (typeof window !== 'undefined' && (window as any).ENGEZNY_CONFIG?.CONTENT_URL) || '';
const S = {
  ar: { t: 'رأيك يهمني ❤️', d: 'جرّب الموقع وقولي رأيك، ولو فيه حاجة محتاجة تعديل أو أداة ناقصة أو فكرة حابب تضيفها، اكتبلي اقتراحك هنا. رأيك بيساعدني أطور إنجزني وأخليه أفضل للجميع. الموقع لسه بيتطور واقتراحاتك محل اهتمام.', ph: 'اكتب رأيك أو اقتراحك هنا…', nm: 'اسمك (اختياري)', as: 'هتنشر باسم', send: 'إرسال التعليق', sending: 'جاري الإرسال…', more: 'عرض المزيد', none: 'لسه مفيش تعليقات. كن أول واحد يكتب رأيه.', guest: 'زائر', adm: 'إدارة الموقع', pin: 'اقتراح مميز', ok_p: 'وصل تعليقك وهيظهر بعد ما يتراجع. شكرًا ليك 💜', ok_a: 'تم نشر تعليقك. شكرًا ليك 💜', priv: 'الاسم اختياري ومفيش بيانات تانية بتتجمع. بنستخدم بصمة مشفّرة مؤقتة لمنع السبام بس. التعليق بيظهر كنص عادي.', cnt: 'تعليق', e: { too_short: 'اكتب تعليق أطول شوية.', too_long: 'التعليق طويل (الحد 600 حرف).', too_many_links: 'روابط كتير في التعليق (الحد رابطين).', spam: 'التعليق شكله سبام.', rate_limited: 'بعتّ تعليقات كتير. جرّب بعد شوية.', daily_cap: 'الموقع وصل للحد اليومي للتعليقات. جرّب بكرة.', duplicate: 'التعليق ده اتبعت قبل كده.', comments_off: 'التعليقات مقفولة حاليًا.', network: 'مفيش اتصال بالسيرفر. جرّب تاني.' } },
  en: { t: 'Your opinion matters ❤️', d: 'Try the site and tell me what you think. If something needs fixing, a tool is missing, or you have an idea, write it here. Your feedback helps me improve Engezny for everyone. The site is still growing and your suggestions matter.', ph: 'Write your feedback or suggestion…', nm: 'Your name (optional)', as: 'Posting as', send: 'Send comment', sending: 'Sending…', more: 'Show more', none: 'No comments yet. Be the first to share your thoughts.', guest: 'Guest', adm: 'Site admin', pin: 'Featured suggestion', ok_p: 'Thanks! Your comment will appear after it is reviewed. 💜', ok_a: 'Your comment is published. Thanks! 💜', priv: 'Name is optional and no other data is collected. A temporary hashed IP is used only to stop spam. Comments show as plain text.', cnt: 'comments', e: { too_short: 'Please write a bit more.', too_long: 'Comment is too long (600 characters max).', too_many_links: 'Too many links (2 max).', spam: 'This looks like spam.', rate_limited: 'Too many comments sent. Try again later.', daily_cap: 'The daily comment limit was reached. Try tomorrow.', duplicate: 'This comment was already sent.', comments_off: 'Comments are closed right now.', network: 'Cannot reach the server. Try again.' } },
};
export function Comments({ user }: { user: { display: string } | null }) {
  const ar = getCurrentLang() === 'ar'; const s = ar ? S.ar : S.en;
  const [items, setItems] = useState<C[]>([]); const [total, setTotal] = useState(0); const [on, setOn] = useState(true); const [ready, setReady] = useState(false);
  const [text, setText] = useState(''); const [name, setName] = useState(''); const [hp, setHp] = useState(''); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const shown = useRef(10);
  const load = useCallback(async (n?: number) => {
    if (!base()) return; if (n) shown.current = n;
    try {
      let all: C[] = [], tot = 0, onn = true;
      for (let off = 0; off < shown.current && off < 200; off += 30) {
        const lim = Math.min(30, shown.current - off);
        const r = await (await fetch(`${base()}/api/comments?off=${off}&limit=${lim}`)).json(); if (!r.ok) return;
        onn = r.on !== false; tot = r.total || 0; all = all.concat(r.items || []); if (!r.items || r.items.length < lim) break;
      }
      setItems(all); setTotal(tot); setOn(onn); setReady(true);
    } catch { /* keep what we have */ }
  }, []);
  useEffect(() => {
    load(); const f = () => { if (!document.hidden) load(); }; const t = window.setInterval(f, 45000); document.addEventListener('visibilitychange', f);
    return () => { window.clearInterval(t); document.removeEventListener('visibilitychange', f); };
  }, [load]);
  if (!base() || (ready && !on)) return null;
  const fmt = (t: number) => { try { return new Date(t).toLocaleString(ar ? 'ar-EG' : undefined, { dateStyle: 'medium', timeStyle: 'short' }); } catch { return ''; } };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); if (busy) return; setMsg(null);
    if (text.trim().length < 3) { setMsg({ ok: false, t: s.e.too_short }); return; }
    setBusy(true);
    try {
      const a = loadAuth(); const r = await (await fetch(base() + '/api/comments', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, name: user ? '' : name, website: hp, token: user && a ? a.token : undefined }) })).json();
      if (r.ok) { setText(''); setMsg({ ok: true, t: r.status === 'published' ? s.ok_a : s.ok_p }); if (r.status === 'published') load(); }
      else setMsg({ ok: false, t: (s.e as any)[r.error] || s.e.network });
    } catch { setMsg({ ok: false, t: s.e.network }); } finally { setBusy(false); }
  };
  return (
    <section className="eg-cm" id="comments" aria-labelledby="cm-t">
      <div className="eg-cm-in">
        <h2 id="cm-t">{s.t}</h2><p className="eg-cm-d">{s.d}</p>
        <form className="eg-cm-form" onSubmit={submit} noValidate>
          <textarea value={text} onChange={(e) => setText(e.target.value.slice(0, 600))} placeholder={s.ph} rows={3} maxLength={600} dir="auto" aria-label={s.ph} />
          <div className="eg-cm-row">
            {user ? <span className="eg-cm-as">{s.as}: <b>{user.display}</b></span> : <input type="text" value={name} onChange={(e) => setName(e.target.value.slice(0, 30))} placeholder={s.nm} maxLength={30} aria-label={s.nm} dir="auto" autoComplete="off" />}
            <span className="eg-cm-n">{text.length}/600</span>
            <input className="eg-cm-hp" type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" value={hp} onChange={(e) => setHp(e.target.value)} name="website" />
            <button type="submit" className="eg-btn" disabled={busy || text.trim().length < 3}>{busy ? s.sending : s.send}</button>
          </div>
          {msg && <p className={'eg-cm-msg' + (msg.ok ? ' ok' : ' bad')} role="status">{msg.t}</p>}
          <p className="eg-cm-priv">{s.priv}</p>
        </form>
        {ready && total > 0 && <p className="eg-cm-cnt">{total} {s.cnt}</p>}
        <ul className="eg-cm-list">
          {items.map((c) => (
            <li key={c.id} className={'eg-cm-item' + (c.pinned ? ' is-pin' : '')}>
              <div className="eg-cm-h"><b>{c.name || s.guest}</b>{c.pinned ? <span className="eg-cm-tag">⭐ {s.pin}</span> : null}<time>{fmt(c.ts)}</time></div>
              <p className="eg-cm-t" dir="auto">{c.text}</p>
              {c.reply && <div className="eg-cm-rep"><div className="eg-cm-h"><b>إنجزني | Engezny</b><span className="eg-cm-badge">{s.adm}</span>{c.reply_ts ? <time>{fmt(c.reply_ts)}</time> : null}</div><p className="eg-cm-t" dir="auto">{c.reply}</p></div>}
            </li>
          ))}
        </ul>
        {ready && items.length === 0 && <p className="eg-cm-none">{s.none}</p>}
        {items.length < total && <button type="button" className="eg-link eg-cm-more" onClick={() => load(items.length + 10)}>{s.more}</button>}
      </div>
    </section>
  );
}
