import React from 'react';
const logoOk = new Map<string, boolean>();
export function ToolLogo({ url, logo }: { url: string; logo?: string }) {
    let origin = '';
    if (logo) return <img className="eg-logo is-on" alt="" loading="lazy" decoding="async" draggable={false} src={logo} />;
    try { origin = new URL(url).origin; } catch { return null; }
    const [st, setSt] = React.useState<'load' | 'ok' | 'bad'>(logoOk.get(origin) === false ? 'bad' : logoOk.get(origin) ? 'ok' : 'load');
    if (st === 'bad') return null;
    return <img className={'eg-logo' + (st === 'ok' ? ' is-on' : '')} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" draggable={false}
        src={'https://t1.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&size=64&url=' + encodeURIComponent(origin)}
        onLoad={() => { logoOk.set(origin, true); setSt('ok'); }} onError={() => { logoOk.set(origin, false); setSt('bad'); }} />;
}
