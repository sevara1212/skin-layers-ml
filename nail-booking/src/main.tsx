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
/** Re-renders the whole tree when the language changes; open screens and forms keep their state. */
function Root({ view }: { view: () => ComponentChildren }) {
  const [, set] = useState(lang);
  onLang(() => set(lang));
  return <>{view()}<Toasts /></>;
}

initTelegram();
const root = document.getElementById('app')!;
if (__DEMO__) Promise.all([import('./demo.ts'), import('./stage.tsx')]).then(([d, { Stage, Pocket }]) => {
  const framed = parent !== window && /^#(client|master)$/.test(location.hash);
  useBackend(framed ? d.framedApi() : d.localApi);
  const side = (master: boolean) => <App key={String(master)} demoMaster={master} />;
  // On a real phone the app fills the screen; anywhere wider it is shown inside two phones.
  render(<Root view={() => (framed ? side(location.hash === '#master') : innerWidth < 600 ? <Pocket side={side} /> : <Stage />)} />, root);
});
else render(<Root view={() => (tg ? <App /> : <Outside />)} />, root);
