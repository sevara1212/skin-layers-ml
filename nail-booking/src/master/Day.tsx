import { useState } from 'preact/hooks';
import type { Block, MasterBooking } from '../../shared/types.ts';
import { DAY, addDays, dayOf, dayStart, minutesOf, timeOf } from '../../shared/time.ts';
import { T, dur, itemNames, loc, longDay, money, monthShort, shortDay, weekShort } from '../i18n/index.ts';
import { api, get, post } from '../api.ts';
import { openUrl, tap } from '../tg.ts';
import { AskSheet, Failed, Field, Icon, Row, Sheet, Skeleton, Toggle, toast, useAction, useLoad, type Ask } from '../ui.tsx';

interface DayData { day: string; bookings: MasterBooking[]; blocks: Block[]; counts: Record<string, number>; conflicts: MasterBooking[]; refunds: MasterBooking[] }
const ms = (s: string) => Date.parse(s);

export function badge(b: MasterBooking): [string, string] {
  if (b.status === 'held') return [T.m_held, 'wait'];
  if (b.status === 'completed') return [T.m_completed, 'done'];
  if (b.status === 'no_show') return [T.m_no_show, 'bad'];
  if (b.status === 'cancelled') return [b.cancelled_by === 'master' ? T.m_cancel_master : T.m_cancel_client, 'off'];
  if (b.reschedule_offered_at) return [T.m_offered, 'wait'];
  if (b.client_confirmed_at) return [T.m_coming, 'good'];
  return b.master_confirmed_at ? [T.m_ok, 'good'] : [T.m_new, 'new'];
}

export function DayTab({ off }: { off: number }) {
  const today = dayOf(Date.now(), off), [day, setDay] = useState(today);
  const { data, error, reload } = useLoad(() => get<DayData>('/m/day?day=' + day), [day], 30_000);
  const [open, setOpen] = useState<MasterBooking | null>(null), [blocking, setBlocking] = useState(false), [ask, setAsk] = useState<Ask | null>(null), [list, setList] = useState<'conflicts' | 'refunds' | null>(null);
  const label = day === today ? T.today : day === addDays(today, 1) ? T.tomorrow : null;
  const fresh = data?.day === day ? data : null;
  const live = (fresh?.bookings ?? []).filter((b) => b.status !== 'cancelled'), gone = (fresh?.bookings ?? []).filter((b) => b.status === 'cancelled');
  const rows = [...live.map((b) => ({ s: ms(b.starts_at), b, x: null })), ...(fresh?.blocks ?? []).map((x) => ({ s: ms(x.starts_at), b: null, x }))].sort((a, b) => a.s - b.s);
  const total = live.filter((b) => b.status !== 'no_show').reduce((n, b) => n + b.price, 0);

  const span = (x: Block) => { const a = Math.max(ms(x.starts_at), dayStart(day, off)), z = Math.min(ms(x.ends_at), dayStart(day, off) + DAY); return z - a >= DAY ? T.block_all_day : `${timeOf(a, off)} – ${minutesOf(z, off) === 0 ? '24:00' : timeOf(z, off)}`; };
  return (
    <main class="screen">
      <h1>{label ?? shortDay(day)}</h1>
      <p class="muted under">{label ? longDay(day) : longDay(day).split(', ')[1]}{total > 0 && <>, {money(total)}</>}</p>
      <div class="strip">{Array.from({ length: 30 }, (_, i) => addDays(today, i)).map((d) => (
        <button key={d} class="day" aria-pressed={d === day} aria-label={longDay(d)} onClick={() => { tap(); setDay(d); }}><span>{weekShort(d)}</span><b>{Number(d.slice(8))}</b><span>{data?.counts[d] ? <i class="count">{data.counts[d]}</i> : monthShort(d)}</span></button>))}</div>

      {!!data?.conflicts.length && <button class="notice" onClick={() => setList('conflicts')}><Icon n="alert" /><span><b>{T.conflicts(data.conflicts.length)}</b><span>{T.conflicts_text}</span></span><Icon n="right" s={18} /></button>}
      {!!data?.refunds.length && <button class="notice" onClick={() => setList('refunds')}><Icon n="alert" /><span><b>{T.refunds(data.refunds.length)}</b></span><Icon n="right" s={18} /></button>}

      {error && !fresh ? <Failed e={error} retry={reload} /> : !fresh ? <Skeleton /> : !rows.length ? <div class="empty"><b>{T.empty_day}</b><p>{T.empty_day_text}</p></div> :
        <ol class="agenda">{rows.map(({ b, x }) => b
          ? <li key={b.id}><time>{timeOf(ms(b.starts_at), off)}<small>{timeOf(ms(b.ends_at), off)}</small></time><BookingCard b={b} open={() => setOpen(b)} /></li>
          : <li key={'x' + x!.id}><time>{minutesOf(Math.max(ms(x!.starts_at), dayStart(day, off)), off) ? timeOf(ms(x!.starts_at), off) : ''}</time>
            <button class="blocked" onClick={() => setAsk({ title: T.blocked, text: T.unblock_ask, yes: T.unblock, run: async () => { await api('DELETE', '/m/blocks/' + x!.id); await reload(); } })}><Icon n="lock" s={18} /><span><b>{x!.note || T.blocked}</b><span>{span(x!)}</span></span></button></li>)}</ol>}
      <button class="btn wide outline" onClick={() => setBlocking(true)}><Icon n="lock" s={18} />{T.block}</button>
      {gone.length > 0 && <section><h2>{T.st_cancelled}</h2>{gone.map((b) => <p key={b.id} class="gone-row"><button class="link" onClick={() => setOpen(b)}><span>{timeOf(ms(b.starts_at), off)}</span> {b.client.name}</button><span class="muted">{badge(b)[0]}</span></p>)}</section>}

      {list && data && <Sheet title={list === 'conflicts' ? T.conflicts(data.conflicts.length) : T.refunds(data.refunds.length)} onClose={() => setList(null)}>
        {data[list].map((b) => <div key={b.id} class="stack"><small class="muted">{shortDay(dayOf(ms(b.starts_at), off))}, {timeOf(ms(b.starts_at), off)}</small><BookingCard b={b} open={() => { setList(null); setOpen(b); }} /></div>)}</Sheet>}
      {open && <BookingSheet b={open} off={off} onClose={() => setOpen(null)} changed={(b) => { setOpen(b); reload(); }} />}
      {blocking && <BlockSheet day={day} off={off} onClose={() => setBlocking(false)} saved={(n) => { setBlocking(false); reload(); toast(n ? T.conflicts(n) : T.blocked_ok, n > 0); }} />}
      {ask && <AskSheet a={ask} onClose={() => setAsk(null)} />}
    </main>
  );
}

function BookingCard({ b, open }: { b: MasterBooking; open: () => void }) {
  const [text, kind] = badge(b);
  return (
    <button class={'card visit' + (b.conflict ? ' conflict' : '') + (b.status !== 'confirmed' && b.status !== 'held' ? ' past' : '')} onClick={open}>
      <span class="top"><b>{b.client.name}</b><span class={'tag ' + (b.conflict ? 'bad' : kind)}>{b.conflict ? T.conflict : text}</span></span>
      <span>{itemNames(b)}</span>
      <span class="muted contact">{b.client.username && <span>@{b.client.username}</span>}{b.client.phone && <span>{b.client.phone}</span>}</span>
      <span class="price">{money(b.price)}{b.deposit_status === 'paid' && <small class="muted">{T.deposit_paid.toLowerCase()}</small>}</span>
    </button>
  );
}

function BookingSheet({ b, off, onClose, changed }: { b: MasterBooking; off: number; onClose: () => void; changed: (b: MasterBooking) => void }) {
  const [busy, go] = useAction(), [ask, setAsk] = useState<Ask | null>(null);
  const s = ms(b.starts_at), started = s < Date.now(), [text, kind] = badge(b), live = b.status === 'confirmed';
  const act = async (a: string, msg?: string) => { changed(await post<MasterBooking>(`/m/bookings/${b.id}/${a}`)); if (msg) toast(msg); };
  if (ask) return <AskSheet a={ask} onClose={() => setAsk(null)} />;
  return (
    <Sheet title={b.client.name} onClose={onClose}>
      <p class="tags"><span class={'tag ' + kind}>{text}</span>{b.conflict && <span class="tag bad">{T.conflict}</span>}</p>
      <div class="card summary flat">
        <p class="line"><Icon n="clock" />{shortDay(dayOf(s, off))}, {timeOf(s, off)} – {timeOf(ms(b.ends_at), off)}</p>
        {b.items.map((i) => <p key={i.id} class="sumrow"><span>{loc(i)}<small class="muted">{dur(i.duration_min)}</small></span><span>{money(i.price)}</span></p>)}
        {b.items.length > 1 && <p class="sumrow total"><span>{T.total}</span><span>{money(b.price)}</span></p>}
        {b.deposit_status !== 'none' && b.deposit_status !== 'pending' && <p class="sumrow muted"><span>{({ paid: T.deposit_paid, kept: T.deposit_kept, refunded: T.refunded, refund_due: T.act_refunded + '?', awaiting_choice: T.deposit } as any)[b.deposit_status]}</span><span>{money(b.deposit_amount)}</span></p>}
      </div>
      {!b.client.can_message && <p class="muted small">{T.no_bot}</p>}
      <div class="pair">
        {(b.client.username || b.client.phone) && <button class="btn quiet" onClick={() => openUrl(b.client.username ? 'https://t.me/' + b.client.username : 'https://t.me/' + b.client.phone)}><Icon n="chat" s={20} />{T.act_message}</button>}
        {b.client.phone && <a class="btn quiet" href={'tel:' + b.client.phone}><Icon n="phone" s={20} />{T.act_call}</a>}
      </div>
      {b.deposit_status === 'refund_due' && <button class="btn wide" disabled={busy} onClick={() => go(() => act('refunded', T.saved))}>{T.act_refunded}</button>}
      {live && !started && !b.master_confirmed_at && <button class="btn wide" disabled={busy} onClick={() => go(() => act('confirm'))}>{T.act_confirm}</button>}
      {started && (live || b.status === 'no_show') && <button class="btn wide" disabled={busy} onClick={() => go(() => act('complete', T.saved))}>{T.act_complete}</button>}
      <div class="rows">
        {live && !started && <Row icon="move" onClick={() => setAsk({ title: T.act_offer, text: T.offer_ask, yes: T.offer_go, run: () => act('offer', T.offered) })}>{T.act_offer}</Row>}
        {started && (live || b.status === 'completed') && <Row icon="close" onClick={() => go(() => act('no_show', T.saved))}>{T.act_no_show}</Row>}
        {live && <Row icon="close" onClick={() => setAsk({ title: T.cancel_ask, text: b.deposit_status === 'paid' ? T.m_cancel_ask_deposit(money(b.deposit_amount)) : T.m_cancel_ask, yes: T.yes_cancel, no: T.keep, danger: true, run: () => act('cancel', T.cancelled) })}>{T.act_cancel}</Row>}
      </div>
    </Sheet>
  );
}

function BlockSheet({ day, off, onClose, saved }: { day: string; off: number; onClose: () => void; saved: (conflicts: number) => void }) {
  const [all, setAll] = useState(false), [a, setA] = useState(day), [z, setZ] = useState(day), [from, setFrom] = useState('13:00'), [to, setTo] = useState('14:00'), [note, setNote] = useState(''), [busy, go] = useAction();
  const at = (d: string, t: string) => new Date(dayStart(d, off) + (Number(t.slice(0, 2)) * 60 + Number(t.slice(3))) * 60_000).toISOString();
  const save = () => go(async () => {
    const r = await post<{ conflicts: MasterBooking[] }>('/m/blocks', { starts_at: all ? at(a, '00:00') : at(a, from), ends_at: all ? at(addDays(z < a ? a : z, 1), '00:00') : at(a, to), note });
    saved(r.conflicts.length);
  });
  return (
    <Sheet title={T.block} onClose={onClose}>
      <Toggle label={T.block_all_day} on={all} set={setAll} />
      {all ? <div class="pair"><Field label={T.from_day}><input type="date" value={a} onInput={(e) => setA(e.currentTarget.value)} /></Field><Field label={T.to_day}><input type="date" min={a} value={z < a ? a : z} onInput={(e) => setZ(e.currentTarget.value)} /></Field></div>
        : <><Field label={longDay(a)}><input type="date" value={a} onInput={(e) => e.currentTarget.value && setA(e.currentTarget.value)} /></Field>
          <div class="pair"><Field label={T.from}><input type="time" step={300} value={from} onInput={(e) => setFrom(e.currentTarget.value)} /></Field><Field label={T.to}><input type="time" step={300} value={to} onInput={(e) => setTo(e.currentTarget.value)} /></Field></div></>}
      <Field label={T.note}><input value={note} maxLength={200} onInput={(e) => setNote(e.currentTarget.value)} /></Field>
      <button class="btn wide" disabled={busy || !a || (!all && !(from < to))} onClick={save}>{T.block_save}</button>
    </Sheet>
  );
}
