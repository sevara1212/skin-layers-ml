import { useState } from 'preact/hooks';
import type { Client, Stats } from '../../shared/types.ts';
import { dayOf } from '../../shared/time.ts';
import { T, money, shortDay } from '../i18n/index.ts';
import { api, get } from '../api.ts';
import { openUrl } from '../tg.ts';
import { Failed, Field, Icon, Sheet, Skeleton, toast, useAction, useLoad } from '../ui.tsx';

export function ClientsTab({ off }: { off: number }) {
  const { data, error, reload } = useLoad(() => get<Client[]>('/m/clients'), []), [q, setQ] = useState(''), [open, setOpen] = useState<Client | null>(null);
  const digits = q.replace(/\D/g, ''), hit = (c: Client) => !q || c.name.toLowerCase().includes(q.toLowerCase()) || (c.username ?? '').includes(q.toLowerCase().replace('@', '')) || (!!digits && (c.phone ?? '').includes(digits));
  return (
    <main class="screen"><h1>{T.tab_clients}</h1>
      {error && !data ? <Failed e={error} retry={reload} /> : !data ? <Skeleton /> : !data.length ? <div class="empty"><p>{T.clients_empty}</p></div> : <>
        <input class="search" type="search" placeholder={T.search} aria-label={T.search} value={q} onInput={(e) => setQ(e.currentTarget.value)} />
        <div class="card rows people">{data.filter(hit).map((c) => (
          <button key={c.id} class="row" onClick={() => setOpen(c)}><span class="avatar">{(c.name[0] ?? '?').toUpperCase()}</span>
            <span><b>{c.name}</b><span class="muted">{T.visits(c.visits)}{c.last_visit && `, ${shortDay(dayOf(Date.parse(c.last_visit), off))}`}</span></span>{c.no_shows > 0 && <span class="tag bad">{T.no_shows_n(c.no_shows)}</span>}<Icon n="right" s={18} /></button>))}</div></>}
      {open && <ClientSheet c={open} off={off} onClose={() => setOpen(null)} saved={() => { setOpen(null); reload(); toast(T.saved); }} />}
    </main>
  );
}
function ClientSheet({ c, off, onClose, saved }: { c: Client; off: number; onClose: () => void; saved: () => void }) {
  const [notes, set] = useState(c.notes), [busy, go] = useAction();
  return (
    <Sheet title={c.name} onClose={onClose}>
      <p class="muted">{[c.username && '@' + c.username, c.phone].filter(Boolean).join(', ')}</p>
      <p>{T.visits(c.visits)}{c.last_visit && <><br />{T.last_visit}: {shortDay(dayOf(Date.parse(c.last_visit), off))}</>}</p>
      <div class="pair">
        {(c.username || c.phone) && <button class="btn quiet" onClick={() => openUrl('https://t.me/' + (c.username || c.phone))}><Icon n="chat" s={20} />{T.act_message}</button>}
        {c.phone && <a class="btn quiet" href={'tel:' + c.phone}><Icon n="phone" s={20} />{T.act_call}</a>}
      </div>
      <Field label={T.notes}><textarea rows={4} maxLength={2000} placeholder={T.notes_ph} value={notes} onInput={(e) => set(e.currentTarget.value)} /></Field>
      <button class="btn wide" disabled={busy || notes === c.notes} onClick={() => go(async () => { await api('PATCH', '/m/clients/' + c.id, { notes }); saved(); })}>{T.save}</button>
    </Sheet>
  );
}

export function StatsTab() {
  const { data, error, reload } = useLoad(() => get<Record<'today' | 'week' | 'month', Stats>>('/m/stats'), []), [k, setK] = useState<'today' | 'week' | 'month'>('week');
  const s = data?.[k];
  return (
    <main class="screen"><h1>{T.tab_stats}</h1>
      <div class="seg">{([['today', T.today], ['week', T.week], ['month', T.month]] as const).map(([v, n]) => <button key={v} aria-pressed={k === v} onClick={() => setK(v)}>{n}</button>)}</div>
      {error && !data ? <Failed e={error} retry={reload} /> : !s ? <Skeleton /> : <dl class="card stats">
        <div class="main"><dt>{T.s_revenue}</dt><dd>{money(s.revenue)}</dd></div>
        <div><dt>{T.s_expected}</dt><dd>{money(s.expected)}</dd></div>
        <div><dt>{T.s_bookings}</dt><dd>{s.bookings}</dd></div>
        <div><dt>{T.s_no_shows}</dt><dd>{s.no_shows}</dd></div></dl>}
    </main>
  );
}
