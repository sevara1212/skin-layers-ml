import type { ComponentChildren } from 'preact';
import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import { T, applyLang, errorText, lang } from './i18n/index.ts';
import { post } from './api.ts';
import { buzz, tg } from './tg.ts';

// ---------------------------------------------------------------- icons: one 24px stroke set
const P: Record<string, string> = {
  plus: 'M12 5v14M5 12h14', check: 'M5 12.5l4.5 4.5L19 7.5', back: 'M19 12H5M11 6l-6 6 6 6', close: 'M6 6l12 12M18 6L6 18', right: 'M9 6l6 6-6 6',
  pin: 'M12 21s7-6.1 7-11.5A7 7 0 0 0 5 9.5C5 14.9 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  insta: 'M8 3.5h8A4.5 4.5 0 0 1 20.5 8v8a4.5 4.5 0 0 1-4.5 4.5H8A4.5 4.5 0 0 1 3.5 16V8A4.5 4.5 0 0 1 8 3.5zM12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM16.8 7.2v.01',
  cal: 'M5 5.5h14A1.5 1.5 0 0 1 20.5 7v12a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 19V7A1.5 1.5 0 0 1 5 5.5zM3.5 10h17M8 3v4M16 3v4',
  clock: 'M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17zM12 7.5V12l3 2', move: 'M4 9h13l-3.5-3.5M20 15H7l3.5 3.5',
  chat: 'M20.5 11.5a8 8 0 0 1-11.8 7L4 20l1.4-4.3a8 8 0 1 1 15.1-4.2z',
  phone: 'M6.5 3.5h3l1.5 4-2 1.5a12 12 0 0 0 6 6l1.5-2 4 1.5v3a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.5 5.7a2 2 0 0 1 2-2.2z',
  users: 'M9 11.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 19.5c.5-3.5 3-5.5 6.5-5.5s6 2 6.5 5.5M16 4.8a3.5 3.5 0 0 1 0 6.4M18 14.5c2 .7 3.2 2.5 3.5 5',
  chart: 'M4 20h16M7 16v-5M12 16V6M17 16v-8', gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 9.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM9 19.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  image: 'M5 4.5h14A1.5 1.5 0 0 1 20.5 6v12a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 18V6A1.5 1.5 0 0 1 5 4.5zM4 17l5-5 4 4 2.5-2.5 5 5M15.5 9v.01',
  play: 'M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17zM10 8.8v6.4l5.2-3.2z',
  lunch: 'M5 9.5h11V14a5.5 5.5 0 0 1-11 0zM16 11h1.5a2.5 2.5 0 0 1 0 5H15.5M8 3.5v2.5M12 3.5v2.5',
  lock: 'M6.5 10.5h11A1.5 1.5 0 0 1 19 12v7a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 19v-7a1.5 1.5 0 0 1 1.5-1.5zM8 10.5V8a4 4 0 0 1 8 0v2.5',
  alert: 'M12 4l9 16H3zM12 10v4.5M12 17.2v.01', copy: 'M9 8.5h9.5V20H9zM15 8.5V4H5.5v11.5H9', eye: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 14.7a2.7 2.7 0 1 0 0-5.4 2.7 2.7 0 0 0 0 5.4z',
};
export const Icon = ({ n, s = 22 }: { n: keyof typeof P & string; s?: number }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={P[n]} /></svg>
);
export const Star = () => <svg width="15" height="15" viewBox="0 0 24 24" fill="var(--star)" aria-hidden="true"><path d="M12 2.8l2.9 6 6.5.9-4.7 4.6 1.1 6.5L12 17.7l-5.8 3.1 1.1-6.5L2.6 9.7l6.5-.9z" /></svg>;

// ---------------------------------------------------------------- the polish swatches: the brand mark of this app
const NAIL = 'M4 50C1 28 7 4 20 4s19 24 16 46c-1.2 9-6 14-16 14S5.2 59 4 50z';
const SHADES = ['#f3d9cf', '#e3b3a6', '#c98a7d', '#a85b57', '#7a2f36', '#d9a79c', '#efe3dc'];
export const Swatches = () => (
  <div class="swatches" aria-hidden="true">
    {SHADES.map((c, i) => (
      <svg key={c} viewBox="0 0 40 68" style={{ '--i': i - 3 }}><path d={NAIL} fill={c} /><path d="M12 14c-4 8-5 18-4 28" stroke="#fff" stroke-opacity=".55" stroke-width="2.6" stroke-linecap="round" fill="none" /></svg>
    ))}
  </div>
);
/** Fills with polish once, when a booking is made. */
export const PaintedNail = () => (
  <svg class="painted" viewBox="0 0 40 68" aria-hidden="true">
    <clipPath id="nail"><path d={NAIL} /></clipPath>
    <path d={NAIL} fill="var(--soft)" /><g clip-path="url(#nail)"><rect class="paint" x="0" y="0" width="40" height="68" fill="var(--rose)" /></g>
    <path class="gloss" d="M12 14c-4 8-5 18-4 28" stroke="#fff" stroke-opacity=".6" stroke-width="2.6" stroke-linecap="round" fill="none" />
  </svg>
);

// ---------------------------------------------------------------- Telegram buttons, with page fallbacks
const backs: { current: (() => void) | null }[] = [];
/** Only the topmost layer reacts, so Back closes a sheet without also leaving the page under it. */
export function useBack(fn: (() => void) | null) {
  const ref = useRef(fn); ref.current = fn;
  const on = !!fn;
  useEffect(() => {
    if (!tg || !on) return;
    backs.push(ref);
    const h = () => { if (backs.at(-1) === ref) ref.current?.(); };
    tg.BackButton.onClick(h); tg.BackButton.show();
    return () => { backs.splice(backs.indexOf(ref), 1); tg.BackButton.offClick(h); if (!backs.length) tg.BackButton.hide(); };
  }, [on]);
}
/** Telegram's own MainButton; in a plain browser, the same button drawn by the page. */
export function MainAction({ text, onClick, busy = false, disabled = false }: { text: string; onClick: () => void; busy?: boolean; disabled?: boolean }) {
  const ref = useRef(onClick); ref.current = onClick;
  const M = tg?.MainButton;
  useEffect(() => {
    if (!M) return;
    const h = () => ref.current();
    M.onClick(h);
    return () => { M.offClick(h); M.hideProgress(); M.hide(); };
  }, []);
  useEffect(() => {
    if (!M) return;
    const css = getComputedStyle(document.documentElement), v = (k: string) => css.getPropertyValue(k).trim();
    const off = disabled || busy;
    M.setParams({ text, color: v(off ? '--off' : '--btn'), text_color: v(off ? '--off-ink' : '--btn-ink'), is_active: !off, is_visible: true });
    busy ? M.showProgress(true) : M.hideProgress();
  }, [text, busy, disabled]);
  return M ? null : <div class="bar"><button class="btn wide" disabled={disabled || busy} onClick={onClick}>{busy ? T.loading : text}</button></div>;
}

export const LangSwitch = ({ save = true }: { save?: boolean }) => (
  <div class="langs" role="group" aria-label="Язык / Til">{([['ru', 'Рус'], ['uz', 'O‘zb']] as const).map(([l, n]) => (
    <button key={l} lang={l} aria-pressed={lang === l} onClick={() => { applyLang(l); if (save) post('/lang', { lang: l }).catch(() => {}); }}>{n}</button>))}</div>
);

// ---------------------------------------------------------------- layout
export function Screen({ title, back, children, class: cls = '' }: { title?: string; back?: () => void; children: ComponentChildren; class?: string }) {
  useBack(back ?? null);
  useEffect(() => { scrollTo(0, 0); }, []);
  return (
    <main class={'screen ' + cls}>
      {!tg && back && <button class="round backbtn" onClick={back} aria-label={T.back}><Icon n="back" /></button>}
      {title && <h1>{title}</h1>}
      {children}
    </main>
  );
}
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ComponentChildren }) {
  const ref = useRef<HTMLDialogElement>(null);
  useBack(onClose);
  useEffect(() => { ref.current!.showModal(); document.documentElement.style.overflow = 'hidden'; return () => { document.documentElement.style.overflow = ''; }; }, []);
  return (
    <dialog ref={ref} class="sheet" aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => { if (e.target === ref.current) onClose(); }}>
      <div class="sheet-in">
        <header><h2>{title}</h2><button class="round" onClick={onClose} aria-label={T.close}><Icon n="close" /></button></header>
        {children}
      </div>
    </dialog>
  );
}
export interface Ask { title: string; text: string; yes: string; no?: string; danger?: boolean; run: () => Promise<unknown> | void }
export function AskSheet({ a, onClose }: { a: Ask; onClose: () => void }) {
  const [busy, go] = useAction();
  return (
    <Sheet title={a.title} onClose={onClose}>
      <p class="muted">{a.text}</p>
      <button class={'btn wide ' + (a.danger ? 'danger' : '')} disabled={busy} onClick={() => go(async () => { await a.run(); onClose(); })}>{a.yes}</button>
      <button class="btn wide quiet" onClick={onClose}>{a.no ?? T.back}</button>
    </Sheet>
  );
}
export const Row = ({ icon, children, onClick, href }: { icon: string; children: ComponentChildren; onClick?: () => void; href?: string }) => {
  const inner = <><span class="dot"><Icon n={icon} s={20} /></span><span>{children}</span><Icon n="right" s={18} /></>;
  return href ? <a class="row" href={href}>{inner}</a> : <button class="row" onClick={onClick}>{inner}</button>;
};
export const Field = ({ label, hint, children }: { label: string; hint?: string; children: ComponentChildren }) => <label class="field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>;
export const Toggle = ({ label, on, set, disabled }: { label: string; on: boolean; set: (v: boolean) => void; disabled?: boolean }) => (
  <label class="toggle"><span>{label}</span><input type="checkbox" role="switch" checked={on} disabled={disabled} onChange={(e) => set(e.currentTarget.checked)} /></label>
);
export const Skeleton = ({ n = 3 }: { n?: number }) => <div role="status" aria-label={T.loading}>{Array.from({ length: n }, (_, i) => <div key={i} class="skeleton" />)}</div>;

// ---------------------------------------------------------------- toast + async helpers
let show: (s: string, bad: boolean) => void = () => {};
export const toast = (s: string, bad = false) => { show(s, bad); buzz(bad ? 'error' : 'success'); };
export function Toasts() {
  const [m, set] = useState<{ s: string; bad: boolean } | null>(null), timer = useRef(0);
  const box = useRef<HTMLDivElement>(null);
  show = (s, bad) => { set({ s, bad }); clearTimeout(timer.current); timer.current = window.setTimeout(() => set(null), 3500); };
  // A popover sits above open dialogs, where an ordinary element would be hidden.
  useEffect(() => { const e = box.current as any; if (!e?.showPopover) return; if (e.matches(':popover-open')) e.hidePopover(); if (m) e.showPopover(); }, [m]);
  return <div ref={box} popover="manual" class={'toast' + (m?.bad ? ' bad' : '')} role="status">{m?.s}</div>;
}
/** Runs one action at a time; a failure becomes a readable message. */
export function useAction(): [boolean, (f: () => Promise<unknown>) => Promise<boolean>] {
  const [busy, set] = useState(false), lock = useRef(false);
  return [busy, async (f) => {
    if (lock.current) return false;
    lock.current = true; set(true);
    try { await f(); return true; } catch (e) { console.warn(e); toast(errorText(e), true); return false; } finally { lock.current = false; set(false); }
  }];
}
/** Loads, and reloads when the app comes back to the front (and every `every` ms while visible). */
export function useLoad<R>(f: () => Promise<R>, deps: unknown[], every = 0): { data: R | null; error: unknown; reload: () => Promise<void>; set: (r: R) => void } {
  const [data, set] = useState<R | null>(null), [error, fail] = useState<unknown>(null), run = useRef(0);
  const reload = useCallback(async () => {
    const id = ++run.current;
    try { const r = await f(); if (id === run.current) { set(r); fail(null); } } catch (e) { if (id === run.current) fail(e); }
  }, deps);
  useEffect(() => {
    reload();
    const vis = () => { if (!document.hidden) reload(); };
    document.addEventListener('visibilitychange', vis);
    const t = every ? setInterval(vis, every) : 0;
    return () => { run.current++; document.removeEventListener('visibilitychange', vis); clearInterval(t); };
  }, deps);
  return { data, error, reload, set };
}
export const Failed = ({ e, retry }: { e: unknown; retry: () => void }) => <div class="empty"><p>{errorText(e)}</p><button class="btn quiet" onClick={retry}>{T.retry}</button></div>;
