// Standalone build: replaces the Instinct File kit with plain browser equivalents.
import React, { useCallback, useState } from 'react';
export function FileCard({ children, lang, dir }: { children: React.ReactNode; lang?: string; dir?: string }) {
  return <div className="eg-root" lang={lang} dir={dir}>{children}</div>;
}
export function FileRouter({ children }: { children: React.ReactNode }) { return <>{children}</>; }
export function useLocalState<T>(key: string, init: T): [T, (v: T) => void, { ready: boolean; message: string }] {
  const [v, setV] = useState<T>(() => { try { const s = localStorage.getItem(key); return s == null ? init : (JSON.parse(s) as T); } catch { return init; } });
  const set = useCallback((n: T) => { setV(n); try { localStorage.setItem(key, JSON.stringify(n)); } catch { /* storage full or blocked */ } }, [key]);
  return [v, set, { ready: true, message: '' }];
}
