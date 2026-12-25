import '@fontsource-variable/onest';
import './styles.css';
import { render } from 'preact';
import { useState } from 'preact/hooks';
import type { Me } from '../shared/types.ts';
import { T } from './i18n/index.ts';
import { get, useBackend } from './api.ts';
import { initTelegram, tg } from './tg.ts';
import { Failed, Skeleton, Swatches, Toasts, useLoad } from './ui.tsx';
import { Client } from './client/Client.tsx';
import { Master } from './master/Master.tsx';

function App({ demoMaster }: { demoMaster?: boolean }) {
  const { data: me, error, reload } = useLoad(() => get<Me>('/me'), []);
  // Buttons in client messages carry ?r= / ?again=; those always mean the client side.
  const [asClient, setAsClient] = useState(/[?&](r|again|paid)=/.test(location.search));
  if (!me) return error ? <Failed e={error} retry={reload} /> : <main class="screen"><Skeleton n={5} /></main>;
  const master = demoMaster ?? me.is_master;
  return master && !asClient ? <Master me={me} asClient={() => { reload(); setAsClient(true); }} /> : <Client me={me} reload={reload} toMaster={master ? () => setAsClient(false) : undefined} />;
}
const Outside = () => (
  <main class="screen outside"><Swatches /><h1>{T.open_tg}</h1><p class="muted">{T.open_tg_text}</p></main>
);
/** Preview build only: flips between the two sides. */
function Demo() {
  const [m, set] = useState(location.hash === '#master');
  return <><div class="demo"><button aria-pressed={!m} onClick={() => set(false)}>Клиент</button><button aria-pressed={m} onClick={() => set(true)}>Мастер</button></div><App key={String(m)} demoMaster={m} /></>;
}

initTelegram();
const root = document.getElementById('app')!;
if (__DEMO__) import('./demo.ts').then((d) => { useBackend(d.demoApi); render(<><Demo /><Toasts /></>, root); });
else render(<>{tg ? <App /> : <Outside />}<Toasts /></>, root);
