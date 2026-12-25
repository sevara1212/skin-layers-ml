import './font.css';
import './styles.css';
import { render } from 'preact';
import { useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import type { Me } from '../shared/types.ts';
import { T, applyLang, lang, onLang } from './i18n/index.ts';
import { get, useBackend } from './api.ts';
import { initTelegram, tg } from './tg.ts';
import { Failed, LangSwitch, Skeleton, Swatches, Toasts, useLoad } from './ui.tsx';
import { Client } from './client/Client.tsx';
import { Master } from './master/Master.tsx';

function App({ demoMaster }: { demoMaster?: boolean }) {
  const { data: me, error, reload } = useLoad(() => get<Me>('/me').then((m) => { applyLang(m.lang); return m; }), []);
  // Buttons in client messages carry ?r= / ?again=; those always mean the client side.
  const [asClient, setAsClient] = useState(/[?&](r|again|paid)=/.test(location.search));
  if (!me) return error ? <Failed e={error} retry={reload} /> : <main class="screen"><Skeleton n={5} /></main>;
  const master = demoMaster ?? me.is_master;
  return master && !asClient ? <Master me={me} asClient={() => { reload(); setAsClient(true); }} /> : <Client me={me} reload={reload} toMaster={master ? () => setAsClient(false) : undefined} />;
}
const Outside = () => (
  <main class="screen outside"><LangSwitch save={false} /><Swatches /><h1>{T.open_tg}</h1><p class="muted">{T.open_tg_text}</p></main>
);
/** Preview build only: flips between the two sides. */
function Demo() {
  const [m, set] = useState(location.hash === '#master');
  return <><div class="demo"><button aria-pressed={!m} onClick={() => set(false)}>{T.d_client}</button><button aria-pressed={m} onClick={() => set(true)}>{T.d_master}</button></div><App key={String(m)} demoMaster={m} /></>;
}

/** Re-renders the whole tree when the language changes; open screens and forms keep their state. */
function Root({ view }: { view: () => ComponentChildren }) {
  const [, set] = useState(lang);
  onLang(() => set(lang));
  return <>{view()}<Toasts /></>;
}

initTelegram();
const root = document.getElementById('app')!;
if (__DEMO__) import('./demo.ts').then((d) => { useBackend(d.demoApi); render(<Root view={() => <Demo />} />, root); });
else render(<Root view={() => (tg ? <App /> : <Outside />)} />, root);
