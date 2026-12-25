import { Hono, type Context } from 'hono';
import { MASTER, AppError, payReady, type Env } from './env.ts';
import { HOLD_MS, Salon, type BookingRow, type ClientRow } from './booking.ts';
import { texts } from './texts.ts';
import { safeEqual, verifySigned, type TgUser } from './telegram.ts';
import { normPhone, onUpdate } from './bot.ts';
import { click, payLinks, payme } from './pay.ts';
import { DAY, addDays, dayOf, dayStart, isDay } from '../shared/time.ts';
import { cleanSpans, hoursOf } from '../shared/slots.ts';
import type { Block, Client, Hours, Me, Service, Stats } from '../shared/types.ts';

type App = { Bindings: Env; Variables: { salon: Salon; user: TgUser; client: ClientRow } };
type C = Context<App>;
const app = new Hono<App>();
const iso = (ms: number) => new Date(ms).toISOString();

app.onError((e, c) => {
  if (e instanceof AppError) return c.json({ error: e.code }, e.status);
  console.error(e);
  return c.json({ error: 'server' }, 500);
});
app.use('*', async (c, next) => { c.set('salon', new Salon(c.env, (p) => c.executionCtx.waitUntil(p.catch((e) => console.error('background', e))))); await next(); });

// ------------------------------------------------------------------ open endpoints
app.get('/api/photo/:id', async (c) => {
  const s = c.get('salon'), p = await s.db.one<{ file_id: string }>('photos', `id=eq.${Number(c.req.param('id')) || 0}`);
  if (!p) return c.notFound();
  const f = await s.tg.call('getFile', { file_id: p.file_id });
  if (!f.ok) return c.notFound();
  const r = await fetch(`${c.env.TG_API || 'https://api.telegram.org'}/file/bot${c.env.BOT_TOKEN}/${f.result.file_path}`);
  return new Response(r.body, { headers: { 'content-type': 'image/jpeg', 'cache-control': 'public, max-age=604800' } });
});
app.post('/tg/webhook', async (c) => {
  if (!c.env.WEBHOOK_SECRET || !safeEqual(c.req.header('x-telegram-bot-api-secret-token') ?? '', c.env.WEBHOOK_SECRET)) return c.text('no', 403);
  // Always 200: a retried update could repeat an action.
  try { await onUpdate(c.get('salon'), await c.req.json()); } catch (e) { console.error('webhook', e); }
  return c.text('ok');
});
app.post('/pay/payme', async (c) => c.json(await payme(c.get('salon'), c.req.raw)));
app.post('/pay/click', async (c) => c.json(await click(c.get('salon'), Object.fromEntries(new URLSearchParams(await c.req.text())))));

// ------------------------------------------------------------------ who is calling
app.use('/api/*', async (c, next) => {
  const raw = (c.req.header('authorization') ?? '').replace(/^tma /, '');
  const d = raw ? await verifySigned(raw, c.env.BOT_TOKEN, 86_400) : null;
  if (!d?.user) throw new AppError('open_in_telegram', 401);
  c.set('user', JSON.parse(d.user));
  await next();
});
const clientOf = async (c: C) => c.get('client') ?? (c.set('client', await c.get('salon').client(c.get('user'))), c.get('client'));
const own = (c: C) => c.get('salon').own(c.req.param('id')!, c.get('user').id);
const body = async (c: C) => (await c.req.json().catch(() => ({}))) as Record<string, any>;
const when = (v: unknown) => { const t = Date.parse(String(v)); if (!Number.isFinite(t)) throw new AppError('bad_input'); return t; };

// ------------------------------------------------------------------ client
app.get('/api/me', async (c) => {
  const s = c.get('salon'), cl = await clientOf(c);
  const [m, services, week, rows, returning] = await Promise.all([s.master(), s.services(true), s.week(),
    s.db.all<BookingRow>('bookings', `client_id=eq.${cl.id}&status=neq.held&or=(cancelled_by.is.null,cancelled_by.neq.system)&order=starts_at.desc&limit=20`), s.returning(cl)]);
  return c.json<Me>({ is_master: s.isMaster(c.get('user').id), lang: s.isMaster(c.get('user').id) ? m.lang : cl.lang, name: cl.name, has_phone: !!cl.phone, can_message: cl.can_message, profile: await s.profile(m), services, week,
    bookings: await Promise.all(rows.map((b) => s.view(b))), pay: payReady(c.env), bot: c.env.BOT_USERNAME, returning });
});
app.post('/api/lang', async (c) => {
  const { lang } = await body(c);
  if (lang !== 'ru' && lang !== 'uz') throw new AppError('bad_input');
  await c.get('salon').setLang(c.get('user'), lang);
  return c.json({});
});
app.get('/api/days', async (c) => {
  const s = c.get('salon'), cl = await clientOf(c), move = c.req.query('booking'), from = c.req.query('from');
  let dur = 0;
  if (move) dur = (await s.own(move, c.get('user').id)).items.reduce((n, i) => n + i.duration_min, 0);
  else {
    const all = await s.services(true), ids = new Set((c.req.query('services') ?? '').split(',').map(Number));
    dur = all.filter((x) => ids.has(x.id)).reduce((n, x) => n + x.duration_min, 0);
  }
  if (!dur) throw new AppError('services_changed', 409);
  return c.json(await s.days(dur, isDay(from) ? from : null, await s.returning(cl), move));
});
app.post('/api/hold', async (c) => {
  const b = await body(c);
  if (!Array.isArray(b.services)) throw new AppError('bad_input');
  const r = await c.get('salon').hold(await clientOf(c), b.services.map(Number), when(b.starts_at));
  return c.json(await c.get('salon').view(r));
});
app.post('/api/bookings/:id/release', async (c) => { await c.get('salon').release(await own(c)); return c.json({}); });
app.get('/api/bookings/:id', async (c) => c.json(await c.get('salon').view(await own(c))));
app.post('/api/bookings/:id/confirm', async (c) => {
  const s = c.get('salon'), b = await own(c), { contact } = await body(c);
  if (typeof contact === 'string' && contact) {
    const d = await verifySigned(contact, c.env.BOT_TOKEN, 86_400), x = d?.contact ? JSON.parse(d.contact) : null;
    if (x?.phone_number && Number(x.user_id) === c.get('user').id) {
      b.clients.phone = normPhone(x.phone_number);
      await s.db.patch('clients', `id=eq.${b.clients.id}`, { phone: b.clients.phone });
    }
  }
  const r = await s.confirm(b);
  return c.json({ booking: await s.view(r), pay: r.status === 'held' ? payLinks(c.env, r) : null, hold_ms: HOLD_MS });
});
app.post('/api/bookings/:id/move', async (c) => { const s = c.get('salon'); return c.json(await s.view(await s.move(await own(c), when((await body(c)).starts_at)))); });
app.post('/api/bookings/:id/cancel', async (c) => { const s = c.get('salon'); return c.json(await s.view(await s.cancelByClient(await own(c)))); });
app.post('/api/bookings/:id/refund', async (c) => {
  const s = c.get('salon'), b = await own(c);
  if (!await s.refund(b)) throw new AppError('outdated', 409);
  return c.json(await s.view(await s.booking(b.id)));
});

// ------------------------------------------------------------------ master (only her Telegram ID)
app.use('/api/m/*', async (c, next) => { if (!c.get('salon').isMaster(c.get('user').id)) throw new AppError('forbidden', 403); await next(); });

const visible = `master_id=eq.${MASTER}&or=(status.in.(confirmed,completed,no_show),and(status.eq.held,deposit_status.eq.pending),cancelled_by.in.(client,master))&order=starts_at`;
app.get('/api/m/day', async (c) => {
  const s = c.get('salon'), off = (await s.master()).tz_offset_min, q = c.req.query('day'), day = isDay(q) ? q : dayOf(Date.now(), off);
  const a = dayStart(day, off), today = dayStart(dayOf(Date.now(), off), off);
  const [plan, rows, blocks, strip, conflicts, refunds] = await Promise.all([
    s.plan(),
    s.db.all<any>('bookings', `${visible}&starts_at=gte.${iso(a)}&starts_at=lt.${iso(a + DAY)}&select=*,clients(*)`),
    s.db.all<Block>('blocks', `master_id=eq.${MASTER}&starts_at=lt.${iso(a + DAY)}&ends_at=gt.${iso(a)}&order=starts_at&select=id,starts_at,ends_at,note`),
    s.db.all<BookingRow>('bookings', `master_id=eq.${MASTER}&status=eq.confirmed&starts_at=gte.${iso(today)}&starts_at=lt.${iso(today + 30 * DAY)}&select=starts_at`),
    s.conflicts(),
    s.db.all<any>('bookings', `master_id=eq.${MASTER}&deposit_status=eq.refund_due&order=cancelled_at&select=*,clients(*)`),
  ]);
  const counts: Record<string, number> = {};
  for (const b of strip) { const d = dayOf(Date.parse(b.starts_at), off); counts[d] = (counts[d] ?? 0) + 1; }
  const off_days = Array.from({ length: 30 }, (_, i) => dayOf(today + i * DAY, off)).filter((d) => !hoursOf(d, plan).spans.length);
  return c.json({ day, hours: hoursOf(day, plan), off_days, bookings: await s.masterViews(rows), blocks, counts, conflicts, refunds: await s.masterViews(refunds) });
});
app.post('/api/m/bookings/:id/:action', async (c) => {
  const s = c.get('salon'), b = await s.booking(c.req.param('id'));
  switch (c.req.param('action')) {
    case 'confirm': if (!(await s.ack(b.id)).length) throw new AppError('outdated', 409); break;
    case 'offer': await s.offerMove(b); break;
    case 'cancel': await s.cancelByMaster(b); break;
    case 'complete': await s.finish(b, 'completed'); break;
    case 'no_show': await s.finish(b, 'no_show'); break;
    case 'refunded': await s.markRefunded(b); break;
    default: throw new AppError('not_found', 404);
  }
  return c.json((await s.masterViews([await s.booking(b.id)]))[0]);
});
/** Hours for chosen dates; spans null = back to the usual week. */
app.put('/api/m/day-hours', async (c) => {
  const s = c.get('salon'), b = await body(c), today = dayOf(Date.now(), (await s.master()).tz_offset_min), days: string[] = Array.isArray(b.days) ? [...new Set<string>(b.days)] : [];
  if (!days.length || days.length > 60 || days.some((d) => !isDay(d) || d < today || d > addDays(today, 90))) throw new AppError('bad_input');
  if (b.spans === null) await s.db.del('day_hours', `master_id=eq.${MASTER}&day=in.(${days.join(',')})`);
  else {
    const spans = cleanSpans(b.spans), lunch = b.lunch ? cleanSpans([b.lunch])?.[0] : null;
    if (!spans || lunch === undefined) throw new AppError('bad_hours');
    await s.db.upsert('day_hours', days.map((day) => ({ master_id: MASTER, day, spans, lunch })), 'master_id,day');
  }
  return c.json({ conflicts: await new Salon(c.env, s.bg).conflicts() });
});
app.post('/api/m/blocks', async (c) => {
  const s = c.get('salon'), b = await body(c), a = when(b.starts_at), z = when(b.ends_at);
  if (z <= a || z - a > 60 * DAY) throw new AppError('bad_input');
  await s.db.insert('blocks', { master_id: MASTER, starts_at: iso(a), ends_at: iso(z), note: String(b.note ?? '').slice(0, 200) });
  return c.json({ conflicts: await s.conflicts() });
});
app.delete('/api/m/blocks/:id', async (c) => { await c.get('salon').db.del('blocks', `id=eq.${Number(c.req.param('id'))}&master_id=eq.${MASTER}`); return c.json({}); });

app.get('/api/m/clients', async (c) => c.json(await c.get('salon').db.rpc<Client[]>('client_list', { p_master: MASTER })));
app.patch('/api/m/clients/:id', async (c) => {
  await c.get('salon').db.patch('clients', `id=eq.${Number(c.req.param('id'))}&master_id=eq.${MASTER}`, { notes: String((await body(c)).notes ?? '').slice(0, 2000) });
  return c.json({});
});
app.get('/api/m/stats', async (c) => {
  const s = c.get('salon'), off = (await s.master()).tz_offset_min, today = dayOf(Date.now(), off);
  const monday = addDays(today, -((new Date(today).getUTCDay() + 6) % 7)), first = today.slice(0, 8) + '01';
  const next = new Date(Date.UTC(+today.slice(0, 4), +today.slice(5, 7), 1)).toISOString().slice(0, 10);
  const spans = { today: [today, addDays(today, 1)], week: [monday, addDays(monday, 7)], month: [first, next] } as const;
  const lo = monday < first ? monday : first, hi = addDays(monday, 7) > next ? addDays(monday, 7) : next;
  const rows = await s.db.all<BookingRow>('bookings', `master_id=eq.${MASTER}&status=in.(confirmed,completed,no_show)&starts_at=gte.${iso(dayStart(lo, off))}&starts_at=lt.${iso(dayStart(hi, off))}&select=starts_at,status,price`);
  const calc = ([a, z]: readonly [string, string]): Stats => {
    const x = rows.filter((b) => { const d = dayOf(Date.parse(b.starts_at), off); return d >= a && d < z; });
    const total = (st: string) => x.filter((b) => b.status === st).reduce((n, b) => n + b.price, 0);
    return { bookings: x.length, revenue: total('completed'), expected: total('confirmed'), no_shows: x.filter((b) => b.status === 'no_show').length };
  };
  return c.json({ today: calc(spans.today), week: calc(spans.week), month: calc(spans.month) });
});

const settings = async (s: Salon) => {
  s = new Salon(s.env, s.bg); // re-read after a write
  const [m, services, hours] = await Promise.all([s.master(), s.services(false), s.hours()]);
  const { buffer_min, slot_step_min, min_notice_min, map_url, deposit_enabled } = m;
  return { settings: { ...await s.profile(m), map_url, deposit_enabled, buffer_min, slot_step_min, min_notice_min, payments_ready: s.canPay(), has_pin: m.lat !== null, has_video: !!m.route_video }, services, hours };
};
app.get('/api/m/settings', async (c) => c.json(await settings(c.get('salon'))));

app.post('/api/m/photos/:id/cover', async (c) => {
  const s = c.get('salon'), [first] = await s.db.all<{ sort: string }>('photos', `master_id=eq.${MASTER}&order=sort,id&limit=1&select=sort`);
  if (first) await s.db.patch('photos', `id=eq.${Number(c.req.param('id'))}&master_id=eq.${MASTER}`, { sort: iso(Date.parse(first.sort) - 1000) });
  return c.json(await settings(s));
});
app.delete('/api/m/photos/:id', async (c) => { const s = c.get('salon'); await s.db.del('photos', `id=eq.${Number(c.req.param('id'))}&master_id=eq.${MASTER}`); return c.json(await settings(s)); });

const int = (v: unknown, lo: number, hi: number) => { const n = Number(v); if (!Number.isInteger(n) || n < lo || n > hi) throw new AppError('bad_input'); return n; };
const str = (v: unknown, max: number, required = false) => { const x = String(v ?? '').trim().slice(0, max); if (required && !x) throw new AppError('bad_input'); return x; };
const link = (v: unknown) => { const x = str(v, 500); if (x && !/^https:\/\/\S+$/.test(x)) throw new AppError('bad_link'); return x; };
const FIELDS: Record<string, (v: any) => unknown> = {
  name: (v) => str(v, 60, true), name_uz: (v) => str(v, 60), name_gen: (v) => str(v, 60), bio: (v) => str(v, 400), address: (v) => str(v, 200), map_url: link,
  instagram: (v) => str(v, 100).replace(/^(https?:\/\/)?(www\.)?instagram\.com\//i, '').replace(/^@/, '').replace(/[/?].*$/, '').replace(/[^\w.]/g, ''),
  rating: (v) => { if (v === null || v === '') return null; const n = Number(String(v).replace(',', '.')); if (!(n >= 1 && n <= 5)) throw new AppError('bad_input'); return Math.round(n * 10) / 10; },
  reviews_count: (v) => (v === null || v === '' ? null : int(v, 0, 100000)),
  buffer_min: (v) => int(v, 0, 240), slot_step_min: (v) => int(v, 5, 240), min_notice_min: (v) => int(v, 0, 10080), cancel_cutoff_min: (v) => int(v, 0, 10080),
  deposit_enabled: (v) => v === true, deposit_amount: (v) => int(v, 1000, 100_000_000),
};
app.patch('/api/m/settings', async (c) => {
  const s = c.get('salon'), set: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(await body(c))) if (FIELDS[k]) set[k] = FIELDS[k](v);
  if (set.deposit_enabled && !s.canPay()) throw new AppError('no_payments');
  // A new address makes the old pin and video wrong: better none than a client at the wrong door.
  const m = await s.master(), stale = !!m.address && set.address !== undefined && set.address !== m.address && (m.lat !== null || !!m.route_video);
  if (stale) Object.assign(set, { lat: null, lng: null, route_video: null });
  if (Object.keys(set).length) await s.db.patch('masters', `id=eq.${MASTER}`, set);
  if (stale) s.bg(s.sendMaster(texts(m.lang).m_moved_place));
  return c.json(await settings(s));
});
app.put('/api/m/hours', async (c) => {
  const s = c.get('salon'), list = (await body(c)).hours as Hours[];
  if (!Array.isArray(list) || list.length !== 7) throw new AppError('bad_input');
  await s.db.upsert('working_hours', list.map((h) => {
    const x = { master_id: MASTER, weekday: int(h.weekday, 0, 6), is_off: !!h.is_off, start_min: int(h.start_min, 0, 1440), end_min: int(h.end_min, 0, 1440) };
    if (!x.is_off && x.start_min >= x.end_min) throw new AppError('bad_hours');
    return x;
  }), 'master_id,weekday');
  return c.json({ ...(await settings(s)), conflicts: await new Salon(c.env, s.bg).conflicts() });
});
const service = (b: Record<string, any>): Partial<Service> => {
  const x = { name: str(b.name, 80, true), name_uz: str(b.name_uz, 80), category: str(b.category, 40), category_uz: str(b.category_uz, 40), duration_min: int(b.duration_min, 5, 720), price: int(b.price, 0, 100_000_000), active: b.active !== false, sort: int(b.sort ?? 0, 0, 10000) };
  if (x.active && !x.price) throw new AppError('need_price'); // a blank price must never reach clients
  return x;
};
app.post('/api/m/services', async (c) => { const s = c.get('salon'); await s.db.insert('services', { master_id: MASTER, ...service(await body(c)) }); return c.json(await settings(s)); });
app.put('/api/m/services/:id', async (c) => { const s = c.get('salon'); await s.db.patch('services', `id=eq.${Number(c.req.param('id'))}&master_id=eq.${MASTER}`, service(await body(c))); return c.json(await settings(s)); });
app.delete('/api/m/services/:id', async (c) => { const s = c.get('salon'); await s.db.patch('services', `id=eq.${Number(c.req.param('id'))}&master_id=eq.${MASTER}`, { deleted: true, active: false }); return c.json(await settings(s)); });

export default {
  fetch: app.fetch,
  async scheduled(_e: ScheduledController, env: Env, ctx: ExecutionContext) {
    await new Salon(env, (p) => ctx.waitUntil(p)).tick();
  },
};
