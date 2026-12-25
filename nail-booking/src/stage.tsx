// Preview build only: how it looks on the client's phone and on Diyora's phone, side by side and connected.
import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { T, lang, loc, longDay } from './i18n/index.ts';
import { call, chat, onChange, press, type Role } from './demo.ts';
import { Icon, LangSwitch } from './ui.tsx';
import type { Lang } from '../shared/time.ts';
import p1 from '../public/photos/1.jpg?inline';

function Chat({ role, l, open }: { role: Role; l: Lang; open: () => void }) {
  const [, tick] = useState(0), end = useRef<HTMLDivElement>(null), list = chat(role, l);
  useEffect(() => onChange(() => tick((n) => n + 1)), []);
  useEffect(() => { const e = end.current!; e.scrollTop = e.scrollHeight; }, [list.length]);
  return (
    <div class="chat" ref={end}>{list.map((m, i) => <>
      {list[i - 1]?.day !== m.day && <p class="chatday">{longDay(m.day).split(', ')[0]}</p>}
      <div class="bubble" key={m.id}>
        {/* texts come from worker/texts.ts, which escapes names */}
        <p dangerouslySetInnerHTML={{ __html: m.html }} /><time>{m.time}</time>
      </div>
      {m.buttons.length > 0 && <div class="keys">{m.buttons.map((b) => <button key={b.text} onClick={() => (b.act === 'open' ? open() : b.act && press(m.id, b.act))}>{b.text}</button>)}</div>}
    </>)}</div>
  );
}

function Phone({ role, start }: { role: Role; start: 'chat' | 'app' }) {
  const [view, setView] = useState(start), [note, setNote] = useState<string | null>(null), frame = useRef<HTMLIFrameElement>(null), seen = useRef(chat(role, lang).length), at = useRef(view);
  at.current = view;
  useEffect(() => {
    const send = (d: object) => frame.current?.contentWindow?.postMessage(d, '*');
    const off = onChange(() => {
      send({ demo: 'changed' });
      const now = chat(role, lang);
      if (now.length > seen.current && at.current === 'app') setNote(now.slice(seen.current)[0].html.replace(/<[^>]+>/g, '').replace(/\n+/g, ' '));
      seen.current = now.length;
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
      <div class="stagehead"><div><h1>{loc({ name: 'Диёра', name_uz: 'Diyora' })}</h1><p>{T.d_hint}</p></div><LangSwitch save={false} /></div>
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
