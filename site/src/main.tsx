import React from 'react';
import { createRoot } from 'react-dom/client';
import { FileRouter } from '@instinct/files';
import { AccountProvider } from './account';
import './style.css';

import { applyOverlay, fetchOverlay, readCached, writeCached, content } from './overlay';
import { startSiteConf } from './siteconf';
import { startLive, liveBaseline } from './live';
import { startTrack } from './track';

(async () => {
  // Admin-managed changes: use the saved copy at once, refresh from the server (waits at most 1.2 s). Any failure keeps the built-in data.
  let o = readCached();
  const fresh = await fetchOverlay(1200);
  if (fresh) { o = fresh; writeCached(fresh); } else { void fetchOverlay(8000).then((x) => { if (x) writeCached(x); }); }
  applyOverlay(o); liveBaseline(o);
  try { startSiteConf(content.site); } catch { /* never block the site */ }
  const { App } = await import('./App');
  createRoot(document.getElementById('root')!).render(<FileRouter><AccountProvider><App /></AccountProvider></FileRouter>);
  try { startLive(); } catch { /* never block the site */ }
  try { startTrack(); } catch { /* never block the site */ }
})();
