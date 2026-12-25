import { MASTER, AppError, payReady, type Env } from './env.ts';
import { Db, isConflict } from './db.ts';
import { Telegram, esc, type Button, type TgUser } from './telegram.ts';
import { texts, type When } from './texts.ts';
import type { Block, Booking, Day, DayHours, DepositStatus, Hours, Item, MasterBooking, Profile, Service, Settings } from '../shared/types.ts';
import { DAY, MIN, addDays, dayOf, dayStart, timeOf, type Lang } from '../shared/time.ts';
import { freeSlots, hoursOf, openSpans, outsideHours, type Busy, type Plan } from '../shared/slots.ts';
import { reverseClick } from './pay.ts';

export interface MasterRow extends Omit<Settings, 'photos' | 'payments_ready' | 'has_pin' | 'has_video'> { id: number; lang: Lang; lat: number | null; lng: number | null; route_video: string | null }
export interface ClientRow { id: number; tg_id: number; name: string; username: string | null; phone: string | null; lang: Lang; notes: string; can_message: boolean }
export interface BookingRow extends Omit<Booking, 'can_move' | 'late'> {
  client_id: number; busy_until: string; cancelled_at: string | null; payment_id: number | null;
  master_confirmed_at: string | null; reschedule_offered_at: string | null;
}
type Joined = BookingRow & { clients: ClientRow };

/** Stock pictures from public/photos, shown until she adds her own. */
const STARTER = [1, 2, 3, 4, 5].map((n) => `/photos/${n}.jpg`);
export const MAX_PHOTOS = 12;
const HOLD_MIN = 10, WINDOW = 14, WINDOW_RETURNING = 45, MAX_UPCOMING = 5;
export const HOLD_MS = HOLD_MIN * MIN;
const iso = (ms: number) => new Date(ms).toISOString();
const ms = (s: string) => Date.parse(s);

/** Everything one request needs. `bg` runs work after the response is sent. */
export class Salon {
  db: Db; tg: Telegram;
  private _m?: Promise<MasterRow>; private _p?: Promise<Plan>;
  constructor(public env: Env, public bg: (p: Promise<unknown>) => void) { this.db = new Db(env); this.tg = new Telegram(env); }

  master() { return (this._m ??= this.db.one<MasterRow>('masters', `id=eq.${MASTER}`).then((m) => { if (!m) throw new Error('No master row: run db/seed.sql'); return m; })); }
  hours() { return this.db.all<Hours>('working_hours', `master_id=eq.${MASTER}&order=weekday&select=weekday,is_off,start_min,end_min`); }
  plan() {
    return (this._p ??= Promise.all([this.hours(), this.db.all<DayHours>('day_hours', `master_id=eq.${MASTER}&day=gte.${dayOf(Date.now() - DAY, 0)}&select=day,spans,lunch`)]).then(([week, days]) => ({ week, days })));
  }
  /** Real open hours for the next 7 days, for her public page. */
  async week(): Promise<DayHours[]> {
    const [m, plan] = await Promise.all([this.master(), this.plan()]), off = m.tz_offset_min, today = dayOf(Date.now(), off), a = dayStart(today, off);
    const blocks = (await this.db.all<Block>('blocks', `master_id=eq.${MASTER}&starts_at=lt.${iso(a + 7 * DAY)}&ends_at=gt.${iso(a)}&select=starts_at,ends_at`)).map((b) => ({ s: ms(b.starts_at), e: ms(b.ends_at) }));
    return Array.from({ length: 7 }, (_, i) => addDays(today, i)).map((day) => ({ day, spans: openSpans(day, plan, blocks, off) }));
  }
  services(onlyActive: boolean) { return this.db.all<Service>('services', `master_id=eq.${MASTER}&deleted=is.false${onlyActive ? '&active=is.true' : ''}&order=sort,id&select=id,name,name_uz,category,category_uz,duration_min,price,active,sort`); }
  isMaster(tgId: number) { return String(tgId) === String(this.env.MASTER_TG_ID); }

  photos() { return this.db.all<{ id: number }>('photos', `master_id=eq.${MASTER}&order=sort,id&select=id`); }
  async profile(m: MasterRow): Promise<Profile> {
    const own = await this.photos();
    const { name, name_uz, name_gen, bio, address, instagram, rating, reviews_count, tz_offset_min, cancel_cutoff_min, deposit_enabled, deposit_amount } = m;
    return { name, name_uz, name_gen, bio, address, map_url: mapUrl(m), instagram, rating, reviews_count, tz_offset_min, cancel_cutoff_min,
      deposit_enabled: deposit_enabled && this.canPay(), deposit_amount, photos: own.length ? own.map((p) => `/api/photo/${p.id}`) : STARTER };
  }
  canPay() { const p = payReady(this.env); return p.payme || p.click; }

  // ------------------------------------------------------------ clients
  async client(u: TgUser): Promise<ClientRow> {
    const seen = { name: [u.first_name, u.last_name].filter(Boolean).join(' ').slice(0, 100), username: u.username ?? null };
    const old = await this.db.one<ClientRow>('clients', `master_id=eq.${MASTER}&tg_id=eq.${u.id}`);
    if (!old) return (await this.db.upsert<ClientRow>('clients', { master_id: MASTER, tg_id: u.id, ...seen, lang: u.language_code === 'uz' ? 'uz' : 'ru', can_message: !!u.allows_write_to_pm }, 'master_id,tg_id'))[0];
    const can_message = old.can_message || !!u.allows_write_to_pm;
    if (old.name === seen.name && old.username === seen.username && old.can_message === can_message) return old;
    return (await this.db.patch<ClientRow>('clients', `id=eq.${old.id}`, { ...seen, can_message }))[0];
  }
  async sendClient(c: ClientRow, text: string, buttons: Button[][] = []) {
    const r = await this.tg.send(c.tg_id, text, buttons);
    if (r !== 'failed' && (r === 'ok') !== c.can_message) await this.db.patch('clients', `id=eq.${c.id}`, { can_message: r === 'ok' });
    return r;
  }
  sendMaster(text: string, buttons: Button[][] = []) { return this.tg.send(this.env.MASTER_TG_ID, text, buttons); }

  // ------------------------------------------------------------ slots
  private async busy(from: number, to: number, except?: string): Promise<Busy[]> {
    const [bs, bl] = await Promise.all([
      this.db.all<BookingRow>('bookings', `master_id=eq.${MASTER}&starts_at=lt.${iso(to)}&busy_until=gt.${iso(from)}&or=(status.eq.confirmed,and(status.eq.held,hold_expires_at.gt.${iso(Date.now())}))${except ? `&id=neq.${except}` : ''}&select=starts_at,busy_until`),
      this.db.all<Block>('blocks', `master_id=eq.${MASTER}&starts_at=lt.${iso(to)}&ends_at=gt.${iso(from)}&select=starts_at,ends_at`),
    ]);
    return [...bs.map((b) => ({ s: ms(b.starts_at), e: ms(b.busy_until) })), ...bl.map((b) => ({ s: ms(b.starts_at), e: ms(b.ends_at) }))];
  }
  /** `from` lets "book again in 3 weeks" open further ahead; only returning clients may do that. */
  async days(durationMin: number, from: string | null, returning: boolean, except?: string): Promise<Day[]> {
    const [m, plan] = await Promise.all([this.master(), this.plan()]);
    const off = m.tz_offset_min, now = Date.now(), today = dayOf(now, off);
    const last = addDays(today, (returning ? WINDOW_RETURNING : WINDOW) - 1);
    const start = from && from > today ? (from > last ? last : from) : today;
    const list = Array.from({ length: WINDOW }, (_, i) => addDays(start, i)).filter((d) => d <= last);
    const busy = await this.busy(dayStart(start, off), dayStart(list.at(-1)!, off) + DAY, except);
    const rules = { bufferMin: m.buffer_min, stepMin: m.slot_step_min, noticeMin: m.min_notice_min, off };
    return list.map((day) => ({
      day, off: !hoursOf(day, plan).spans.length,
      slots: freeSlots(day, plan, busy, durationMin, rules, now).map(iso),
    }));
  }
  private async assertFree(start: number, durationMin: number, returning: boolean, except?: string) {
    const m = await this.master(), day = dayOf(start, m.tz_offset_min);
    const d = (await this.days(durationMin, day, returning, except)).find((x) => x.day === day);
    if (!d?.slots.includes(iso(start))) throw new AppError('slot_taken', 409);
  }
  async setLang(u: TgUser, lang: Lang) {
    const c = await this.client(u);
    await this.db.patch('clients', `id=eq.${c.id}`, { lang });
    if (this.isMaster(u.id)) await this.db.patch('masters', `id=eq.${MASTER}`, { lang });
  }
  async returning(c: ClientRow) { return !!(await this.db.one('bookings', `client_id=eq.${c.id}&status=eq.completed&select=id`)); }

  // ------------------------------------------------------------ reading bookings
  async booking(id: string): Promise<Joined> {
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw new AppError('not_found', 404);
    const b = await this.db.one<Joined>('bookings', `id=eq.${id}&master_id=eq.${MASTER}&select=*,clients(*)`);
    if (!b) throw new AppError('not_found', 404);
    return b;
  }
  async own(id: string, tgId: number) {
    const b = await this.booking(id);
    if (Number(b.clients.tg_id) !== tgId) throw new AppError('not_found', 404);
    return b;
  }
  private late(b: BookingRow, m: MasterRow) { return Date.now() > ms(b.starts_at) - m.cancel_cutoff_min * MIN; }
  private canMove(b: BookingRow, m: MasterRow) {
    if (b.status === 'cancelled') return b.cancelled_by === 'master' && ['none', 'awaiting_choice'].includes(b.deposit_status) && Date.now() - ms(b.cancelled_at!) < 30 * DAY;
    if (b.status !== 'confirmed' || ms(b.starts_at) < Date.now()) return false;
    // With a deposit at stake a late move would dodge the cancellation rule, unless she asked for it.
    return b.deposit_status !== 'paid' || !this.late(b, m) || !!b.reschedule_offered_at;
  }
  async view(b: BookingRow): Promise<Booking> {
    const m = await this.master();
    const { id, items, price, starts_at, ends_at, status, hold_expires_at, deposit_amount, deposit_status, cancelled_by, client_confirmed_at } = b;
    return { id, items, price, starts_at, ends_at, status, hold_expires_at, deposit_amount, deposit_status, cancelled_by, client_confirmed_at, can_move: this.canMove(b, m), late: this.late(b, m) };
  }
  async masterViews(rows: Joined[]): Promise<MasterBooking[]> {
    if (!rows.length) return [];
    const [m, plan] = await Promise.all([this.master(), this.plan()]);
    const from = Math.min(...rows.map((b) => ms(b.starts_at))), to = Math.max(...rows.map((b) => ms(b.ends_at)));
    const blocks = await this.db.all<Block>('blocks', `master_id=eq.${MASTER}&starts_at=lt.${iso(to)}&ends_at=gt.${iso(from)}`);
    return Promise.all(rows.map(async (b) => {
      const s = ms(b.starts_at), e = ms(b.ends_at), { id, name, username, phone, can_message } = b.clients;
      return { ...await this.view(b), client: { id, name, username, phone, can_message }, master_confirmed_at: b.master_confirmed_at, reschedule_offered_at: b.reschedule_offered_at,
        conflict: b.status === 'confirmed' && e > Date.now() && (blocks.some((x) => ms(x.starts_at) < e && ms(x.ends_at) > s) || outsideHours(s, e, plan, m.tz_offset_min)) };
    }));
  }
  /** Future confirmed bookings that now sit in blocked time or outside her hours. Never cancelled for her. */
  async conflicts() {
    const rows = await this.db.all<Joined>('bookings', `master_id=eq.${MASTER}&status=eq.confirmed&ends_at=gt.${iso(Date.now())}&order=starts_at&select=*,clients(*)`);
    return (await this.masterViews(rows)).filter((b) => b.conflict);
  }

  // ------------------------------------------------------------ booking
  /** Picking a time locks it straight away for 10 minutes. A client has one lock at a time. */
  async hold(c: ClientRow, serviceIds: number[], start: number) {
    const [m, all, upcoming, returning] = await Promise.all([
      this.master(), this.services(true),
      this.db.all('bookings', `client_id=eq.${c.id}&status=eq.confirmed&starts_at=gt.${iso(Date.now())}&select=id`), this.returning(c),
    ]);
    const ids = [...new Set(serviceIds)], chosen = ids.map((id) => all.find((s) => s.id === id));
    if (!ids.length || chosen.some((s) => !s)) throw new AppError('services_changed', 409);
    if (upcoming.length >= MAX_UPCOMING) throw new AppError('too_many');
    const items: Item[] = chosen.map((s) => ({ id: s!.id, name: s!.name, name_uz: s!.name_uz, price: s!.price, duration_min: s!.duration_min }));
    const dur = items.reduce((n, i) => n + i.duration_min, 0), end = start + dur * MIN;

    await this.db.patch('bookings', `client_id=eq.${c.id}&status=eq.held`, { status: 'cancelled', cancelled_by: 'system', cancelled_at: iso(Date.now()), deposit_status: 'none' });
    await this.db.rpc('sweep_holds');
    await this.assertFree(start, dur, returning);
    try {
      return await this.db.insert<BookingRow>('bookings', {
        master_id: MASTER, client_id: c.id, items, price: items.reduce((n, i) => n + i.price, 0),
        starts_at: iso(start), ends_at: iso(end), busy_until: iso(end + m.buffer_min * MIN),
        status: 'held', hold_expires_at: iso(Date.now() + HOLD_MS),
        deposit_amount: m.deposit_enabled && this.canPay() ? m.deposit_amount : 0,
      });
    } catch (e) { if (isConflict(e)) throw new AppError('slot_taken', 409); throw e; }
  }
  release(b: BookingRow) {
    return this.db.patch('bookings', `id=eq.${b.id}&status=eq.held`, { status: 'cancelled', cancelled_by: 'system', cancelled_at: iso(Date.now()), deposit_status: 'none' });
  }
  /** Turns a hold into a booking, or into "waiting for the deposit" with a fresh 10 minutes. */
  async confirm(b: Joined): Promise<BookingRow> {
    if (b.status === 'confirmed') return b;
    if (!b.clients.phone) throw new AppError('need_phone');
    if (b.deposit_amount > 0) {
      const [r] = await this.db.patch<BookingRow>('bookings', `id=eq.${b.id}&status=eq.held&deposit_status=eq.none`, { deposit_status: 'pending', hold_expires_at: iso(Date.now() + HOLD_MS) });
      if (r) return r;
      const again = await this.booking(b.id);
      if (again.status === 'held' || again.status === 'confirmed') return again;
      throw new AppError('hold_gone', 409);
    }
    const [r] = await this.db.patch<BookingRow>('bookings', `id=eq.${b.id}&status=eq.held`, { status: 'confirmed', hold_expires_at: null, scheduled_at: iso(Date.now()) });
    if (!r) throw new AppError('hold_gone', 409);
    this.bg(this.announce(b.id));
    return r;
  }
  async announce(id: string) {
    const [b, m] = await Promise.all([this.booking(id), this.master()]), w = this.when(b, m, b.clients.lang), W = this.when(b, m, m.lang), paid = b.deposit_status === 'paid' ? b.deposit_amount : 0;
    const t = texts(b.clients.lang), M = texts(m.lang);
    const sent = await this.sendClient(b.clients, t.booked(w, b.price, m.address, paid), [this.mapBtn(m, b.clients.lang), [this.app(t.b_move, `r=${b.id}`)]].filter((x) => x.length));
    if (sent === 'ok') { if (m.lat !== null) await this.sendPlace(b.clients.tg_id, m, b.clients.lang); await this.sendRoute(b.clients.tg_id, m, b.clients.lang); }
    await this.sendMaster(M.m_new(W, who(b.clients), b.price, paid) + (sent === 'blocked' ? '\n\n' + M.m_no_reminders : ''),
      [[{ text: M.b_confirm, callback_data: `m:ok:${b.id}` }, ...chatBtn(b.clients, M.b_message)]]);
  }

  async move(b: Joined, start: number): Promise<BookingRow> {
    const m = await this.master();
    if (!this.canMove(b, m)) throw new AppError('cannot_move', 409);
    const dur = b.items.reduce((n, i) => n + i.duration_min, 0), end = start + dur * MIN;
    await this.db.rpc('sweep_holds');
    await this.assertFree(start, dur, await this.returning(b.clients), b.id);
    let r: BookingRow | undefined;
    try {
      [r] = await this.db.patch<BookingRow>('bookings', `id=eq.${b.id}&status=eq.${b.status}&deposit_status=eq.${b.deposit_status}`, {
        starts_at: iso(start), ends_at: iso(end), busy_until: iso(end + m.buffer_min * MIN), status: 'confirmed', scheduled_at: iso(Date.now()),
        cancelled_by: null, cancelled_at: null, client_confirmed_at: null, master_confirmed_at: null, reschedule_offered_at: null, reminded_24h_at: null, reminded_1h_at: null,
        deposit_status: b.deposit_status === 'awaiting_choice' ? 'paid' : b.deposit_status,
      });
    } catch (e) { if (isConflict(e)) throw new AppError('slot_taken', 409); throw e; }
    if (!r) throw new AppError('outdated', 409);
    const w = this.when(r, m, b.clients.lang), t = texts(b.clients.lang), M = texts(m.lang);
    this.bg(this.sendClient(b.clients, t.moved(w, m.address), [this.mapBtn(m, b.clients.lang), [this.app(t.b_move, `r=${b.id}`)]].filter((x) => x.length)));
    this.bg(this.sendMaster(M.m_moved(this.when(r, m, m.lang), who(b.clients)), [[{ text: M.b_confirm, callback_data: `m:ok:${b.id}` }, ...chatBtn(b.clients, M.b_message)]]));
    return r;
  }

  async cancelByClient(b: Joined): Promise<BookingRow> {
    const m = await this.master();
    if (b.status !== 'confirmed' || ms(b.starts_at) < Date.now()) throw new AppError('outdated', 409);
    const paid = b.deposit_status === 'paid', late = this.late(b, m);
    const deposit_status: DepositStatus = paid ? (late ? 'kept' : 'refund_due') : b.deposit_status;
    const [r] = await this.db.patch<BookingRow>('bookings', `id=eq.${b.id}&status=eq.confirmed&deposit_status=eq.${b.deposit_status}`, { status: 'cancelled', cancelled_by: 'client', cancelled_at: iso(Date.now()), deposit_status });
    if (!r) throw new AppError('outdated', 409);
    this.bg((async () => {
      await this.sendMaster(texts(m.lang).m_cancelled(this.when(b, m, m.lang), who(b.clients), paid && late ? b.deposit_amount : 0), [chatBtn(b.clients, texts(m.lang).b_message)].filter((x) => x.length));
      if (deposit_status === 'refund_due') await this.payBack({ ...b, ...r });
    })());
    return r;
  }

  async cancelByMaster(b: Joined): Promise<void> {
    const m = await this.master(), paid = b.deposit_status === 'paid';
    const [r] = await this.db.patch<BookingRow>('bookings', `id=eq.${b.id}&status=eq.confirmed&deposit_status=eq.${b.deposit_status}`, { status: 'cancelled', cancelled_by: 'master', cancelled_at: iso(Date.now()), deposit_status: paid ? 'awaiting_choice' : b.deposit_status });
    if (!r) throw new AppError('outdated', 409);
    this.bg((async () => {
      const t = texts(b.clients.lang);
      const sent = await this.sendClient(b.clients, t.master_cancelled(this.when(b, m, b.clients.lang), byName(m, b.clients.lang), paid ? b.deposit_amount : 0),
        [[this.app(t.b_other_time, `r=${b.id}`)], ...(paid ? [[{ text: t.b_refund, callback_data: `c:rf:${b.id}` }]] : [])]);
      if (sent !== 'ok') {
        await this.sendMaster(texts(m.lang).m_unreachable(who(b.clients)));
        if (paid) await this.refund({ ...b, ...r }); // can't ask, so give the money back
      }
    })());
  }

  /** Suggests times to the client. The old time stays theirs until they pick. */
  async offerMove(b: Joined) {
    const m = await this.master(), off = m.tz_offset_min;
    if (b.status !== 'confirmed') throw new AppError('outdated', 409);
    const days = (await this.days(b.items.reduce((n, i) => n + i.duration_min, 0), null, false, b.id)).filter((d) => d.slots.length);
    const picks = days.slice(0, 3).flatMap((d) => (d.slots.length > 2 ? [d.slots[0], d.slots[Math.floor(d.slots.length / 2)]] : d.slots)).filter((s) => ms(s) !== ms(b.starts_at));
    if (!picks.length) throw new AppError('no_slots');
    await this.db.patch('bookings', `id=eq.${b.id}&status=eq.confirmed`, { reschedule_offered_at: iso(Date.now()) });
    const t = texts(b.clients.lang), btn = picks.map((s) => ({ text: `${dayOf(ms(s), off).slice(8)}.${dayOf(ms(s), off).slice(5, 7)}, ${timeOf(ms(s), off)}`, callback_data: `rs:${b.id}:${ms(s) / MIN}` }));
    const rows: Button[][] = [];
    for (let i = 0; i < btn.length; i += 2) rows.push(btn.slice(i, i + 2));
    if (await this.sendClient(b.clients, t.offer(this.when(b, m, b.clients.lang), byName(m, b.clients.lang)), [...rows, [this.app(t.b_more_times, `r=${b.id}`)]]) !== 'ok') throw new AppError('unreachable');
  }

  /** The client chose the refund, or never answered. Safe to call twice. */
  async refund(b: Joined) {
    const [r] = await this.db.patch<BookingRow>('bookings', `id=eq.${b.id}&deposit_status=eq.awaiting_choice`, { deposit_status: 'refund_due' });
    if (r) await this.payBack({ ...b, ...r });
    return !!r;
  }
  /** Click can be refunded by API. Payme refunds happen in its cabinet, so she gets a task with a button. */
  async payBack(b: Joined) {
    const M = texts((await this.master()).lang);
    const p = b.payment_id ? await this.db.one<{ id: number; provider: 'payme' | 'click'; provider_ref: string | null }>('payments', `id=eq.${b.payment_id}`) : null;
    if (p?.provider === 'click' && p.provider_ref && await reverseClick(this.env, p.provider_ref)) {
      await this.db.patch('payments', `id=eq.${p.id}`, { state: -2, cancelled_at: iso(Date.now()) });
      await this.markRefunded(b);
      await this.sendMaster(M.m_refund_done(b.deposit_amount));
      return;
    }
    await this.sendMaster(M.m_refund(b.deposit_amount, who(b.clients), p?.provider === 'click' ? 'Click' : 'Payme'), [[{ text: M.b_refunded, callback_data: `m:rf:${b.id}` }]]);
  }
  async markRefunded(b: Joined) {
    const [r] = await this.db.patch('bookings', `id=eq.${b.id}&deposit_status=in.(paid,awaiting_choice,refund_due)`, { deposit_status: 'refunded' });
    if (r) await this.sendClient(b.clients, texts(b.clients.lang).refunded(b.deposit_amount));
    return !!r;
  }

  async finish(b: Joined, status: 'completed' | 'no_show') {
    if (ms(b.starts_at) > Date.now()) throw new AppError('too_early');
    const deposit_status = status === 'no_show' && b.deposit_status === 'paid' ? 'kept' : status === 'completed' && b.deposit_status === 'kept' ? 'paid' : b.deposit_status;
    const [r] = await this.db.patch<BookingRow>('bookings', `id=eq.${b.id}&status=in.(confirmed,completed,no_show)`, { status, deposit_status });
    if (!r) throw new AppError('outdated', 409);
    if (status === 'completed') this.bg(this.thank(b.id));
  }
  async thank(id: string) {
    const [x] = await this.db.rpc<BookingRow[]>('claim_thanks', { p_id: id });
    if (!x) return;
    const b = await this.booking(id), t = texts(b.clients.lang);
    await this.sendClient(b.clients, t.thanks, [[this.app(t.b_again, `again=${id}`)]]);
  }
  ack(id: string) { return this.db.patch('bookings', `id=eq.${id}&status=eq.confirmed`, { master_confirmed_at: iso(Date.now()) }); }

  // ------------------------------------------------------------ once a minute
  async tick() {
    const m = await this.master(), off = m.tz_offset_min;
    await this.db.rpc('sweep_holds');
    const [day, hour, done, silent, digest] = await Promise.all(['claim_24h', 'claim_1h', 'claim_finished', 'claim_silent_refunds', 'claim_digest'].map((f) => this.db.rpc<BookingRow[]>(f)));
    const jobs: (() => Promise<unknown>)[] = [];
    for (const [rows, text] of [[day, 'remind24'], [hour, 'remind1']] as const)
      for (const r of rows) jobs.push(async () => {
        const b = await this.booking(r.id), t = texts(b.clients.lang);
        await this.sendClient(b.clients, t[text](this.when(b, m, b.clients.lang), b.clients.lang === 'uz' ? byName(m, 'uz') : m.name_gen || m.name, m.address), [[{ text: t.b_yes, callback_data: `c:yes:${b.id}` }, { text: t.b_no, callback_data: `c:no:${b.id}` }], this.mapBtn(m, b.clients.lang)].filter((x) => x.length));
      });
    for (const r of done) jobs.push(() => this.thank(r.id));
    for (const r of silent) jobs.push(async () => this.payBack(await this.booking(r.id)));
    if (digest.length) jobs.push(() => this.digest(off));
    // One failure must not swallow the other messages.
    for (const r of await Promise.allSettled(jobs.map((j) => j()))) if (r.status === 'rejected') console.error('tick', r.reason);
  }
  private async digest(off: number) {
    const today = dayOf(Date.now(), off), s = dayStart(today, off), lang = (await this.master()).lang, M = texts(lang);
    const rows = await this.db.all<Joined>('bookings', `master_id=eq.${MASTER}&status=eq.confirmed&starts_at=gte.${iso(s)}&starts_at=lt.${iso(s + DAY)}&order=starts_at&select=*,clients(*)`);
    if (!rows.length) return;
    const lines = rows.map((b) => `<b>${timeOf(ms(b.starts_at), off)}</b>  ${esc(names(b, lang))}, ${esc(b.clients.name)}${b.client_confirmed_at ? ' ✓' : ''}`);
    await this.sendMaster(M.m_digest(today, lines), [[{ text: M.b_confirm_day, callback_data: `m:day:${today}` }], [this.app(M.b_cabinet, '')]]);
  }
  async ackDay(day: string) {
    const off = (await this.master()).tz_offset_min, s = dayStart(day, off);
    await this.db.patch('bookings', `master_id=eq.${MASTER}&status=eq.confirmed&master_confirmed_at=is.null&starts_at=gte.${iso(s)}&starts_at=lt.${iso(s + DAY)}`, { master_confirmed_at: iso(Date.now()) });
  }

  // ------------------------------------------------------------ bits
  when(b: BookingRow, m: MasterRow, lang: Lang): When { const s = ms(b.starts_at); return { day: dayOf(s, m.tz_offset_min), time: timeOf(s, m.tz_offset_min), what: names(b, lang) }; }
  app(text: string, query: string): Button { return { text, web_app: { url: `${this.env.APP_URL}/${query && '?' + query}` } }; }
  mapBtn(m: MasterRow, lang: Lang): Button[] { const url = mapUrl(m), t = texts(lang); return url ? [{ text: /yandex/i.test(url) ? t.b_yandex : t.b_map, url }] : []; }
  /** Her "how to get there" video, a normal one or a round one. */
  async sendRoute(chat: number | string, m: MasterRow, lang: Lang) {
    if (!m.route_video) return;
    const [kind, id] = m.route_video.split(':');
    const r = kind === 'video_note' ? await this.tg.call('sendVideoNote', { chat_id: chat, video_note: id }) : await this.tg.call('sendVideo', { chat_id: chat, video: id, caption: texts(lang).route, supports_streaming: true });
    if (!r.ok) console.error('telegram video', r.error_code, r.description);
  }
  /** The map pin itself (Telegram opens it in any maps app), or the address in words until she has sent one. */
  async sendPlace(chat: number | string, m: MasterRow, lang: Lang) {
    const t = texts(lang), kb = [this.mapBtn(m, lang)].filter((x) => x.length);
    if (m.lat !== null && m.lng !== null) {
      const r = await this.tg.call('sendVenue', { chat_id: chat, latitude: m.lat, longitude: m.lng, title: byName(m, lang), address: m.address || t.on_map, ...(kb.length ? { reply_markup: { inline_keyboard: kb } } : {}) });
      if (r.ok) return;
      console.error('telegram venue', r.error_code, r.description);
    }
    await this.tg.send(chat, m.address ? `📍 ${esc(m.address)}` : t.no_address, kb);
  }
}

export const mapUrl = (m: Pick<MasterRow, 'map_url' | 'address' | 'lat' | 'lng'>) => m.map_url || (m.lat !== null ? `https://yandex.uz/maps/?pt=${m.lng},${m.lat}&z=17&l=map` : m.address ? `https://yandex.uz/maps/?text=${encodeURIComponent('Ташкент, ' + m.address)}` : '');
export const names = (b: { items: Item[] }, lang: Lang) => b.items.map((i) => (lang === 'uz' && i.name_uz) || i.name).join(' + ');
export const byName = (m: MasterRow, lang: Lang) => (lang === 'uz' && m.name_uz) || m.name;
const who = (c: ClientRow) => [esc(c.name), c.username && '@' + esc(c.username), c.phone && esc(c.phone)].filter(Boolean).join('\n');
/** Username first; otherwise Telegram opens a chat by phone number. */
const chatBtn = (c: ClientRow, text: string): Button[] =>
  c.username ? [{ text, url: `https://t.me/${c.username}` }] : c.phone ? [{ text, url: `https://t.me/+${c.phone.replace(/\D/g, '')}` }] : [];
