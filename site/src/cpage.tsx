import React, { useEffect } from 'react';
import { content as ovContent } from './overlay';

// Custom pages made in the admin (#/p/<slug>). Plain text only, links checked again here.
type Sec = { id: string; type: string; title?: string; text?: string; url?: string; alt?: string; label?: string };
export type CPage = { id: string; title: string; seoTitle?: string; seoDesc?: string; sections: Sec[] };
export const customPages = (): CPage[] => { const p = (ovContent as any)?.pages; return p && Array.isArray(p.items) ? p.items : []; };
export const findCPage = (id: string) => customPages().find((p) => p.id === id);
const safeHref = (u?: string) => (u && (/^https:\/\//.test(u) || /^#\//.test(u) || /^\/api\/media\/\d+$/.test(u)) ? u : '');
const mediaSrc = (u?: string) => { if (!u) return ''; if (/^\/api\/media\/\d+$/.test(u)) { const base = ((window as any).ENGEZNY_CONFIG?.CONTENT_URL as string) || ''; return base + u; } return /^https:\/\//.test(u) ? u : ''; };

export function CustomPage({ id, onBack, backLabel }: { id: string; onBack: () => void; backLabel: string }) {
  const page = findCPage(id);
  useEffect(() => {
    if (!page) return; const t0 = document.title; const m = document.querySelector('meta[name="description"]') as HTMLMetaElement | null; const d0 = m?.content;
    const tm = window.setTimeout(() => { document.title = page.seoTitle || page.title || t0; if (m && page.seoDesc) m.content = page.seoDesc; }, 60);
    return () => { window.clearTimeout(tm); document.title = t0; if (m && d0 !== undefined) m.content = d0; };
  }, [page]);
  if (!page) return <section className="eg-hero"><h1>404</h1><p>الصفحة دي مش موجودة أو لسه مش منشورة.</p><button className="eg-back" onClick={onBack}>{backLabel}</button></section>;
  return (
    <article className="eg-cpage" style={{ display: 'flex', flexDirection: 'column', gap: 18, maxWidth: 860, margin: '0 auto', padding: '8px 0 32px' }}>
      <button className="eg-back" onClick={onBack} style={{ alignSelf: 'flex-start' }}>{backLabel}</button>
      {page.sections.map((s) => {
        const href = safeHref(s.url);
        const btn = href && s.label ? <a className="eg-btn eg-btn-pri" href={href} {...(href.startsWith('https://') ? { target: '_blank', rel: 'noopener noreferrer' } : {})} style={{ alignSelf: 'flex-start' }}>{s.label}</a> : null;
        if (s.type === 'hero') return <section key={s.id} className="eg-hero" style={{ textAlign: 'start' }}><h1>{s.title || page.title}</h1>{s.text && <p style={{ whiteSpace: 'pre-wrap' }}>{s.text}</p>}{btn}</section>;
        if (s.type === 'heading') return <h2 key={s.id} style={{ margin: '8px 0 0' }}>{s.title}</h2>;
        if (s.type === 'text') return <div key={s.id}>{s.title && <h3 style={{ margin: '0 0 6px' }}>{s.title}</h3>}<p style={{ whiteSpace: 'pre-wrap', lineHeight: 1.8, margin: 0 }}>{s.text}</p></div>;
        if (s.type === 'image') { const src = mediaSrc(s.url); return src ? <figure key={s.id} style={{ margin: 0 }}><img src={src} alt={s.alt || ''} loading="lazy" style={{ maxWidth: '100%', height: 'auto', borderRadius: 16, display: 'block' }} />{s.title && <figcaption style={{ opacity: .7, fontSize: 14, marginTop: 6 }}>{s.title}</figcaption>}</figure> : null; }
        if (s.type === 'button') return btn ? <div key={s.id}>{btn}</div> : null;
        if (s.type === 'divider') return <hr key={s.id} style={{ border: 0, borderTop: '1px solid var(--line, #ddd)', width: '100%' }} />;
        return null;
      })}
    </article>
  );
}
