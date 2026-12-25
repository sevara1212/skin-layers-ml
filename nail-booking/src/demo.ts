// Fake in-browser backend for the preview build (npm run demo). Sample people and numbers only.
// Slot rules are the real ones; everything else is a small stand-in. Never part of the deployed app.
import type { Block, Booking, Client, Hours, MasterBooking, Me, Service, Settings, Stats } from '../shared/types.ts';
import { DAY, MIN, addDays, dayOf, dayStart } from '../shared/time.ts';
import { freeSlots, outsideHours } from '../shared/slots.ts';
import { ApiError } from './api.ts';
import { lang } from './i18n/index.ts';

const OFF = 300, CARE = ['Маникюр и педикюр', 'Manikyur va pedikyur'], ART = ['Наращивание и дизайн', 'Uzaytirish va dizayn'], iso = (n: number) => new Date(n).toISOString(), ms = Date.parse;
const svc = (id: number, name: string, name_uz: string, [category, category_uz]: string[], duration_min: number, price: number): Service => ({ id, name, name_uz, category, category_uz, duration_min, price, active: true, sort: id });
let services = [svc(1, 'Маникюр + гель-лак', 'Manikyur + gel-lak', CARE, 90, 300000), svc(2, 'Педикюр', 'Pedikyur', CARE, 75, 350000), svc(3, 'Наращивание', 'Tirnoq uzaytirish', ART, 120, 250000), svc(4, 'Дизайн', 'Dizayn', ART, 30, 100000), svc(5, 'Снятие', 'Olib tashlash', ART, 30, 50000)];
let hours: Hours[] = Array.from({ length: 7 }, (_, weekday) => ({ weekday, is_off: weekday === 6, start_min: 600, end_min: weekday === 5 ? 1080 : 1200 }));
let settings: Settings = { name: 'Алина', name_uz: 'Alina', name_gen: 'Алины', bio: '', address: 'ул. Шота Руставели, 24', map_url: 'https://yandex.uz/maps/?text=' + encodeURIComponent('Ташкент, ул. Шота Руставели, 24'), instagram: 'alina.nails', rating: 4.9, reviews_count: 87, has_photo: false, photo_v: '', tz_offset_min: OFF, cancel_cutoff_min: 180, deposit_enabled: false, deposit_amount: 50000, buffer_min: 15, slot_step_min: 30, min_notice_min: 60, payments_ready: true };
const people: Client[] = [['Мадина Рахимова', 'madina_r', '+998 90 000 00 01', 'Миндаль, нюд. Аллергии нет.'], ['Севинч', 'sevinch', '+998 90 000 00 02', ''], ['Ольга Ким', null, '+998 90 000 00 03', ''], ['Вы', 'you', '+998 90 000 00 04', '']]
  .map(([name, username, phone, notes], i) => ({ id: i + 1, name, username, phone, notes, can_message: true, visits: 0, no_shows: 0, last_visit: null }) as Client);
type B = MasterBooking & { cid: number };
let bookings: B[] = [], blocks: Block[] = [], n = 0, phone = false;

function add(cid: number, ids: number[], at: number, o: Partial<B> = {}): B {
  const items = ids.map((i) => services.find((s) => s.id === i)!).map(({ id, name, name_uz, price, duration_min }) => ({ id, name, name_uz, price, duration_min }));
  const { id, name, username, phone, can_message } = people[cid - 1];
  const b: B = { id: 'demo' + ++n, cid, items, price: items.reduce((x, i) => x + i.price, 0), starts_at: iso(at), ends_at: iso(at + items.reduce((x, i) => x + i.duration_min, 0) * MIN), status: 'confirmed', hold_expires_at: null, deposit_amount: 0, deposit_status: 'none', cancelled_by: null, client_confirmed_at: null, can_move: true, late: false, client: { id, name, username, phone, can_message }, master_confirmed_at: null, reschedule_offered_at: null, conflict: false, ...o };
  bookings.push(b);
  return b;
}
{
  const t = dayOf(Date.now(), OFF), at = (d: number, h: number, m = 0) => dayStart(addDays(t, d), OFF) + (h * 60 + m) * MIN, ok = { master_confirmed_at: iso(0) };
  hours[(new Date(t).getUTCDay() + 6) % 7].is_off = false; // the preview always has a working "today"
  hours[(new Date(t).getUTCDay() + 6) % 7].end_min = 1200;
  const past = (h: number, e: number) => (at(0, h) < Date.now() ? { status: 'completed' as const } : e ? { ...ok, client_confirmed_at: iso(0) } : ok);
  add(1, [1, 4], at(0, 10), past(10, 1)); add(2, [2], at(0, 14), past(14, 0)); add(3, [3], at(0, 17), at(0, 17) < Date.now() ? past(17, 0) : {});
  add(1, [1], at(-21, 12), { status: 'completed' }); add(2, [1], at(-3, 11), { status: 'completed' }); add(3, [2], at(-2, 15), { status: 'no_show' }); add(2, [4], at(-1, 12), { status: 'completed' });
  add(2, [1], at(1, 12), ok); add(1, [2], at(3, 11));
  blocks.push({ id: ++n, starts_at: iso(at(0, 13)), ends_at: iso(at(0, 14)), note: 'Обед' });
}
const busy = (except?: string) => [...bookings.filter((b) => b.id !== except && (b.status === 'confirmed' || (b.status === 'held' && ms(b.hold_expires_at!) > Date.now()))).map((b) => ({ s: ms(b.starts_at), e: ms(b.ends_at) + settings.buffer_min * MIN })), ...blocks.map((b) => ({ s: ms(b.starts_at), e: ms(b.ends_at) }))];
const slots = (day: string, dur: number, except?: string) => freeSlots(day, hours, busy(except), dur, { bufferMin: settings.buffer_min, stepMin: settings.slot_step_min, noticeMin: settings.min_notice_min, off: OFF }, Date.now()).map(iso);
const view = (b: B): B => { const s = ms(b.starts_at), e = ms(b.ends_at); return { ...b, can_move: (b.status === 'confirmed' && s > Date.now()) || (b.status === 'cancelled' && b.cancelled_by === 'master' && b.deposit_status !== 'refund_due'), late: Date.now() > s - settings.cancel_cutoff_min * MIN, conflict: b.status === 'confirmed' && e > Date.now() && (blocks.some((x) => ms(x.starts_at) < e && ms(x.ends_at) > s) || outsideHours(s, e, hours, OFF)) }; };
const conflicts = () => bookings.map(view).filter((b) => b.conflict);
const all = () => ({ settings, services, hours });

function handle(method: string, path: string, body: any): unknown {
  const u = new URL('http://x' + path), [, a, b, c, d] = u.pathname.split('/'), q = u.searchParams;
  const get = (id: string) => bookings.find((x) => x.id === id) ?? (() => { throw new ApiError('not_found'); })();
  if (a === 'me') return { is_master: false, lang, name: 'Вы', has_phone: phone, can_message: true, profile: settings, services: services.filter((s) => s.active), hours, bookings: bookings.filter((x) => x.cid === 4 && x.status !== 'held' && x.cancelled_by !== 'system').map(view).reverse(), pay: { payme: true, click: true }, bot: 'alina_nails_bot', returning: false } satisfies Me;
  if (a === 'lang') return {};
  if (a === 'days') { const id = q.get('booking') ?? undefined, dur = (id ? get(id).items : services.filter((s) => q.get('services')!.split(',').includes(String(s.id)))).reduce((x, i) => x + i.duration_min, 0), t = q.get('from') ?? dayOf(Date.now(), OFF); return Array.from({ length: 14 }, (_, i) => addDays(t, i)).map((day) => ({ day, off: false, slots: slots(day, dur, id) })); }
  if (a === 'hold') { bookings = bookings.filter((x) => !(x.cid === 4 && x.status === 'held')); return add(4, body.services, ms(body.starts_at), { status: 'held', hold_expires_at: iso(Date.now() + 10 * MIN), deposit_amount: settings.deposit_enabled ? settings.deposit_amount : 0 }); }
  if (a === 'bookings') {
    const x = get(b);
    if (c === 'release') bookings = bookings.filter((y) => y !== x);
    if (c === 'confirm') { phone = true; if (x.deposit_amount) Object.assign(x, { deposit_status: 'paid' }); Object.assign(x, { status: 'confirmed', hold_expires_at: null }); return { booking: view(x), pay: null }; }
    if (c === 'move') { const len = ms(x.ends_at) - ms(x.starts_at); Object.assign(x, { starts_at: body.starts_at, ends_at: iso(ms(body.starts_at) + len), status: 'confirmed', cancelled_by: null, master_confirmed_at: null, reschedule_offered_at: null, deposit_status: x.deposit_status === 'awaiting_choice' ? 'paid' : x.deposit_status }); }
    if (c === 'cancel') Object.assign(x, { status: 'cancelled', cancelled_by: 'client', deposit_status: x.deposit_status === 'paid' ? (view(x).late ? 'kept' : 'refund_due') : x.deposit_status });
    if (c === 'refund') x.deposit_status = 'refund_due';
    return view(x) as Booking;
  }
  switch (b) {
    case 'day': { const t = q.get('day')!, s = dayStart(t, OFF), counts: Record<string, number> = {}; for (const x of bookings) if (x.status === 'confirmed') { const k = dayOf(ms(x.starts_at), OFF); counts[k] = (counts[k] ?? 0) + 1; }
      return { day: t, bookings: bookings.filter((x) => dayOf(ms(x.starts_at), OFF) === t && x.cancelled_by !== 'system' && x.status !== 'held').map(view).sort((x, y) => ms(x.starts_at) - ms(y.starts_at)), blocks: blocks.filter((x) => ms(x.starts_at) < s + DAY && ms(x.ends_at) > s), counts, conflicts: conflicts(), refunds: bookings.filter((x) => x.deposit_status === 'refund_due').map(view) }; }
    case 'bookings': { const x = get(c); Object.assign(x, { confirm: { master_confirmed_at: iso(0) }, offer: { reschedule_offered_at: iso(0) }, cancel: { status: 'cancelled', cancelled_by: 'master', deposit_status: x.deposit_status === 'paid' ? 'awaiting_choice' : x.deposit_status }, complete: { status: 'completed' }, no_show: { status: 'no_show' }, refunded: { deposit_status: 'refunded' } }[d]); return view(x); }
    case 'blocks': if (method === 'DELETE') { blocks = blocks.filter((x) => x.id !== +c); return {}; } blocks.push({ id: ++n, ...body }); return { conflicts: conflicts() };
    case 'clients': if (method === 'PATCH') { people.find((p) => p.id === +c)!.notes = body.notes; return {}; }
      return people.map((p) => { const mine = bookings.filter((x) => x.cid === p.id && x.status !== 'held'), done = mine.filter((x) => x.status === 'completed'); return { ...p, visits: done.length, no_shows: mine.filter((x) => x.status === 'no_show').length, last_visit: done.map((x) => x.starts_at).sort().at(-1) ?? null, any: mine.length }; }).filter((p) => p.any);
    case 'stats': { const t = dayOf(Date.now(), OFF), mon = addDays(t, -((new Date(t).getUTCDay() + 6) % 7)), f = (from: string, to: string): Stats => { const x = bookings.filter((y) => { const k = dayOf(ms(y.starts_at), OFF); return k >= from && k < to && !['held', 'cancelled'].includes(y.status); }), sum = (s: string) => x.filter((y) => y.status === s).reduce((v, y) => v + y.price, 0); return { bookings: x.length, revenue: sum('completed'), expected: sum('confirmed'), no_shows: x.filter((y) => y.status === 'no_show').length }; };
      return { today: f(t, addDays(t, 1)), week: f(mon, addDays(mon, 7)), month: f(t.slice(0, 8) + '01', t.slice(0, 8) + '32') }; }
    case 'settings': if (method === 'PATCH') settings = { ...settings, ...body, rating: body.rating === undefined ? settings.rating : Number(String(body.rating).replace(',', '.')) || null, reviews_count: Number(body.reviews_count ?? settings.reviews_count), buffer_min: Number(body.buffer_min ?? settings.buffer_min), slot_step_min: Number(body.slot_step_min ?? settings.slot_step_min), min_notice_min: Number(body.min_notice_min ?? settings.min_notice_min) }; return all();
    case 'hours': hours = body.hours; return { ...all(), conflicts: conflicts() };
    case 'services': services = method === 'DELETE' ? services.filter((s) => s.id !== +c) : method === 'PUT' ? services.map((s) => (s.id === +c ? { ...s, ...body } : s)) : [...services, { ...body, id: ++n + 100 }]; return all();
  }
  throw new ApiError('not_found');
}
export const demoApi = async <T,>(method: string, path: string, body?: unknown): Promise<T> => { await new Promise((r) => setTimeout(r, 120)); return structuredClone(handle(method, path, body)) as T; };
