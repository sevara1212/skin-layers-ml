// Preview build only: how it looks on the client's phone and on Diyora's phone, side by side and connected.
import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { T, lang, loc, shortDay } from './i18n/index.ts';
import { call, chat, onChange, press, type Role } from './demo.ts';
import { Icon, LangSwitch } from './ui.tsx';
import type { Lang } from '../shared/time.ts';
import p1 from '../public/photos/1.jpg?inline';

/** Stands in for the map Telegram draws in a location message. */
const MiniMap = () => (
  <svg class="minimap" viewBox="0 0 300 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <rect width="300" height="150" fill="#f1ece1" /><path d="M-10 118C60 96 96 140 170 118S270 92 320 104V160H-10z" fill="#cfe3c4" /><path d="M214-6l30 62 70-18V-10z" fill="#cfe3c4" />
    <g stroke="#fff" fill="none" stroke-width="9"><path d="M-10 62L310 34M70-10L98 160M196-10L214 160" /><path d="M-10 104L310 84" stroke-width="6" /></g><path d="M-10 26C80 2 180 30 310-4" stroke="#f7d98c" stroke-width="10" fill="none" />
    <g fill="#e2dacb"><path d="M18 74l40-4 4 24-40 4zM112 66l34-3 3 22-34 3zM160 62l26-2 3 22-26 2zM114 14l60-5 3 26-60 5zM24 34l34-3 3 18-34 3z" /></g>
    <path d="M150 88s24-21 24-41a24 24 0 0 0-48 0c0 20 24 41 24 41z" fill="#d8433b" /><circle cx="150" cy="47" r="9" fill="#fff" />
  </svg>
);

function Chat({ role, l, open }: { role: Role; l: Lang; open: () => void }) {
  const [, tick] = useState(0), box = useRef<HTMLDivElement>(null), list = chat(role, l), newest = useRef(0);
  useEffect(() => onChange(() => tick((n) => n + 1)), []);
  // Opens at the latest message that has already arrived; then follows the first new one.
  useEffect(() => {
    const e = box.current!, now = Math.max(...list.map((m) => m.id)), first = newest.current ? list.find((m) => m.id > newest.current && !m.later) : undefined, last = list.filter((m) => !m.later).at(-1);
    const el = (m?: { id: number }) => m && e.querySelector<HTMLElement>(`[data-id="${m.id}"]`);
    if (first) e.scrollTo({ top: el(first)!.offsetTop - 44, behavior: 'smooth' }); else if (!newest.current && last) { const x = el(last)!; e.scrollTop = x.offsetTop + x.offsetHeight + 70 - e.clientHeight; }
    newest.current = now;
  }, [list.length]);
  return (
    <div class="chat" ref={box}>{list.map((m, i) => <>
      {m.later ? <p class="chatday">{T.d_later(shortDay(m.day), m.time)}</p> : list[i - 1]?.day !== m.day && <p class="chatday">{shortDay(m.day)}</p>}
      <div class={'bubble' + (m.place || m.video ? ' venue' : '') + (m.later ? ' later' : '')} key={m.id} data-id={m.id}>
        {m.place ? <><MiniMap /><p><b>{m.place.title}</b><br />{m.place.address}</p></>
          : m.video ? <><span class="film"><i><svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" /></svg></i><span>{T.d_video}</span></span><p>{m.html}</p></>
          : /* texts come from worker/texts.ts, which escapes names */ <p dangerouslySetInnerHTML={{ __html: m.html }} />}<time>{m.time}</time>
      </div>
      {m.buttons.length > 0 && <div class={'keys' + (m.later ? ' later' : '')}>{m.buttons.map((b) => <button key={b.text} onClick={() => (b.act === 'open' ? open() : b.act && press(m.id, b.act))}>{b.text}</button>)}</div>}
    </>)}</div>
  );
}

function Phone({ role, start }: { role: Role; start: 'chat' | 'app' }) {
  const [view, setView] = useState(start), [note, setNote] = useState<string | null>(null), frame = useRef<HTMLIFrameElement>(null), seen = useRef(Math.max(...chat(role, lang).map((m) => m.id))), at = useRef(view);
  at.current = view;
  useEffect(() => {
    const send = (d: object) => frame.current?.contentWindow?.postMessage(d, '*');
    const off = onChange(() => {
      send({ demo: 'changed' });
      const now = chat(role, lang), first = now.find((m) => m.id > seen.current && !m.later && m.html);
      if (first && at.current === 'app') setNote(first.html.replace(/<[^>]+>/g, '').replace(/\n+/g, ' '));
      seen.current = Math.max(...now.map((m) => m.id));
    });
    const hear = (e: MessageEvent) => {
      const d = e.data;
      if (e.source !== frame.current?.contentWindow || d?.demo !== 'call') return;
      let out: object;
      try { out = { result: call(d.method, d.path, d.body) }; } catch (x: any) { out = { error: x.code ?? 'server' }; }
      setTimeout(() => send({ demo: 'reply', id: d.id, ...out }), 90);
    };
    addEventListener('message', hear);
    return () => { off(); removeEventListener('message', hear); };
  }, []);
  useEffect(() => { frame.current?.contentWindow?.postMessage({ demo: 'lang', lang }, '*'); }, [lang]);
  useEffect(() => { if (note) { const t = setTimeout(() => setNote(null), 7000); return () => clearTimeout(t); } }, [note]);
  const go = (v: 'chat' | 'app') => { setView(v); setNote(null); }, master = loc({ name: 'Диёра', name_uz: 'Diyora' });
  return (
    <section class="phonecol" aria-label={role === 'master' ? T.d_her_phone : T.d_client_phone}>
      <h2>{role === 'master' ? T.d_her_phone : T.d_client_phone}</h2>
      <div class="views">{([['chat', T.d_msgs], ['app', T.d_app]] as const).map(([k, n]) => <button key={k} aria-pressed={view === k} onClick={() => go(k)}>{n}</button>)}</div>
      <div class="phonebox"><div class="phone">
        <div class="status"><span>9:41</span><i /><svg width="66" height="14" viewBox="0 0 66 14" fill="currentColor" aria-hidden="true"><rect x="0" y="9" width="3" height="5" rx="1" /><rect x="5" y="6" width="3" height="8" rx="1" /><rect x="10" y="3" width="3" height="11" rx="1" /><rect x="15" y="0" width="3" height="14" rx="1" /><rect x="37" y="1" width="24" height="12" rx="3.5" fill="none" stroke="currentColor" /><rect x="39" y="3" width="17" height="8" rx="2" /><rect x="62.5" y="5" width="2" height="4" rx="1" /></svg></div>
        <header>
          {view === 'app' ? <button class="tgx" onClick={() => go('chat')}>{T.close}</button> : <img src={p1} alt="" />}
          <span><b>{master} Nails</b><small>{view === 'app' ? T.d_mini : T.d_bot}</small></span>
          {view === 'app' && <i class="tgx dots" aria-hidden="true">•••</i>}
        </header>
        <div class="screenarea">
          <iframe ref={frame} src={`${__FRAME__}#${role}`} title={T.d_app} hidden={view !== 'app'} onLoad={() => frame.current!.contentWindow!.postMessage({ demo: 'lang', lang }, '*')} />
          {view === 'chat' && <><Chat role={role} l={lang} open={() => go('app')} /><div class="compose"><button onClick={() => go('app')}><Icon n="cal" s={18} />{T.d_menu}</button><span /></div></>}
        </div>
        {note && <button class="push" onClick={() => go('chat')}><img src={p1} alt="" /><span><b>{master} Nails</b><span>{note}</span></span></button>}
      </div></div>
    </section>
  );
}

export function Stage() {
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    const fit = () => box.current?.style.setProperty('--s', String(Math.min(1, Math.max(0.55, Math.min((innerHeight - 220) / 868, (Math.min(innerWidth, 1100) - 72) / 2 / 414)))));
    fit(); addEventListener('resize', fit);
    return () => removeEventListener('resize', fit);
  }, []);
  return (
    <main class="stage" ref={box}>
      <div class="stagehead"><h1>Diyora Nails Bot Preview</h1><LangSwitch save={false} /></div>
      <div class="phones"><Phone role="client" start="app" /><Phone role="master" start="chat" /></div>
    </main>
  );
}

/** The preview on an actual phone: no frame, the screen itself is the phone. */
export function Pocket({ side }: { side: (master: boolean) => ComponentChildren }) {
  const [v, set] = useState<'client' | 'master' | 'msgs'>('client');
  return (
    <><div class="demo">{([['client', T.d_client], ['master', T.d_master], ['msgs', T.d_msgs]] as const).map(([k, n]) => <button key={k} aria-pressed={v === k} onClick={() => set(k)}>{n}</button>)}</div>
      {v === 'msgs' ? <div class="pocketchat"><Chat role="master" l={lang} open={() => set('master')} /></div> : side(v === 'master')}</>
  );
}
