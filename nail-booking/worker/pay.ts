import { createHash } from 'node:crypto';
import { payReady, type Env } from './env.ts';
import type { Salon, BookingRow } from './booking.ts';
import { DbError } from './db.ts';
import { safeEqual } from './telegram.ts';

interface Payment {
  id: number; booking_id: string; provider: 'payme' | 'click'; provider_tx_id: string; provider_ref: string | null; provider_time: number | null;
  amount: number; state: number; reason: number | null; created_at: string; performed_at: string | null; cancelled_at: string | null;
}
const uuid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const t = (s: string | null) => (s ? Date.parse(s) : 0);
const now = () => new Date().toISOString();

export function payLinks(env: Env, b: BookingRow) {
  const ready = payReady(env), back = `${env.APP_URL}/?paid=${b.id}`;
  return {
    payme: ready.payme ? 'https://checkout.paycom.uz/' + btoa(`m=${env.PAYME_MERCHANT_ID};ac.booking_id=${b.id};a=${b.deposit_amount * 100};l=ru;c=${back}`) : null,
    click: ready.click ? 'https://my.click.uz/services/pay?' + new URLSearchParams({
      service_id: env.CLICK_SERVICE_ID!, merchant_id: env.CLICK_MERCHANT_ID!, amount: String(b.deposit_amount), transaction_param: b.id, return_url: back }) : null,
  };
}

/** Booking still waiting for exactly this deposit? */
async function payable(s: Salon, id: unknown): Promise<BookingRow | null> {
  if (typeof id !== 'string' || !uuid.test(id)) return null;
  const b = await s.db.one<BookingRow>('bookings', `id=eq.${id}`);
  return b && b.status === 'held' && b.deposit_status === 'pending' && Date.parse(b.hold_expires_at!) > Date.now() ? b : null;
}
/** While the bank page is open the slot must not slip away. */
const extend = (s: Salon, id: string) => s.db.patch('bookings', `id=eq.${id}&status=eq.held`, { hold_expires_at: new Date(Date.now() + 10 * 60_000).toISOString() });

// ------------------------------------------------------------------ Payme (Merchant API, JSON-RPC)
class Rpc extends Error { constructor(public code: number, public ru: string, public data?: string) { super(ru); } }
const TIMEOUT = 43_200_000; // Payme's own 12-hour limit

export async function payme(s: Salon, req: Request): Promise<object> {
  let id: unknown = null;
  try {
    let pass = '';
    try { pass = atob((req.headers.get('authorization') ?? '').replace(/^Basic /, '')).split(':').slice(1).join(':'); } catch { /* bad base64 */ }
    if (!s.env.PAYME_KEY || !safeEqual(pass, s.env.PAYME_KEY)) throw new Rpc(-32504, 'Недостаточно привилегий');
    const body: any = await req.json().catch(() => { throw new Rpc(-32700, 'Ошибка разбора JSON'); });
    id = body.id ?? null;
    return { jsonrpc: '2.0', id, result: await paymeCall(s, body.method, body.params ?? {}) };
  } catch (e) {
    if (!(e instanceof Rpc)) console.error('payme', e);
    const r = e instanceof Rpc ? e : new Rpc(-32400, 'Системная ошибка');
    return { jsonrpc: '2.0', id, error: { code: r.code, message: { ru: r.ru, uz: r.ru, en: r.ru }, data: r.data } };
  }
}

async function paymeCall(s: Salon, method: string, p: any) {
  const db = s.db;
  const find = async () => {
    const x = await db.one<Payment>('payments', `provider=eq.payme&provider_tx_id=eq.${encodeURIComponent(String(p.id))}`);
    if (!x) throw new Rpc(-31003, 'Транзакция не найдена');
    return x;
  };
  const check = async () => {
    const b = await payable(s, p.account?.booking_id);
    if (!b) throw new Rpc(-31050, 'Запись не найдена или время брони вышло', 'booking_id');
    if (Number(p.amount) !== b.deposit_amount * 100) throw new Rpc(-31001, 'Неверная сумма');
    return b;
  };
  const created = (x: Payment) => ({ create_time: t(x.created_at), transaction: String(x.id), state: x.state });

  switch (method) {
    case 'CheckPerformTransaction': await check(); return { allow: true };
    case 'CreateTransaction': {
      const old = await db.one<Payment>('payments', `provider=eq.payme&provider_tx_id=eq.${encodeURIComponent(String(p.id))}`);
      if (old) {
        if (old.state !== 1) throw new Rpc(-31008, 'Невозможно выполнить операцию');
        if (Date.now() - t(old.created_at) > TIMEOUT) { await db.patch('payments', `id=eq.${old.id}&state=eq.1`, { state: -1, reason: 4, cancelled_at: now() }); throw new Rpc(-31008, 'Время транзакции вышло'); }
        return created(old);
      }
      const b = await check();
      await db.patch('payments', `booking_id=eq.${b.id}&provider=eq.click&state=eq.1`, { state: -1, cancelled_at: now() });
      try {
        const x = await db.insert<Payment>('payments', { booking_id: b.id, provider: 'payme', provider_tx_id: String(p.id), provider_time: p.time, amount: b.deposit_amount });
        await extend(s, b.id);
        return created(x);
      } catch (e) {
        if (e instanceof DbError && e.pg === '23505') throw new Rpc(-31099, 'Оплата этой записи уже идёт', 'booking_id');
        throw e;
      }
    }
    case 'PerformTransaction': {
      const x = await find();
      const r = await db.rpc<string>('perform_payment', { p_payment: x.id });
      if (r === 'gone') {
        await db.patch('payments', `id=eq.${x.id}&state=eq.1`, { state: -1, reason: 4, cancelled_at: now() });
        throw new Rpc(-31008, 'Время брони вышло');
      }
      if (r === 'ok') s.bg(s.announce(x.booking_id));
      const y = await find();
      return { transaction: String(y.id), perform_time: t(y.performed_at), state: y.state };
    }
    case 'CancelTransaction': {
      const x = await find();
      if (x.state > 0) {
        const [done] = await db.patch<Payment>('payments', `id=eq.${x.id}&state=eq.${x.state}`, { state: -x.state, reason: p.reason ?? null, cancelled_at: now() });
        // She refunded it in the Payme cabinet: close the task and tell the client.
        if (done && x.state === 2) s.bg(s.booking(x.booking_id).then((b) => s.markRefunded(b)));
      }
      const y = await find();
      return { transaction: String(y.id), cancel_time: t(y.cancelled_at), state: y.state };
    }
    case 'CheckTransaction': {
      const x = await find();
      return { create_time: t(x.created_at), perform_time: t(x.performed_at), cancel_time: t(x.cancelled_at), transaction: String(x.id), state: x.state, reason: x.reason };
    }
    case 'GetStatement': {
      const from = Number(p.from), to = Number(p.to);
      if (!Number.isFinite(from) || !Number.isFinite(to)) throw new Rpc(-32602, 'Неверные параметры');
      const rows = await db.all<Payment>('payments', `provider=eq.payme&provider_time=gte.${from}&provider_time=lte.${to}&order=provider_time`);
      return { transactions: rows.map((x) => ({ id: x.provider_tx_id, time: x.provider_time, amount: x.amount * 100, account: { booking_id: x.booking_id }, create_time: t(x.created_at), perform_time: t(x.performed_at), cancel_time: t(x.cancelled_at), transaction: String(x.id), state: x.state, reason: x.reason })) };
    }
    default: throw new Rpc(-32601, 'Метод не найден');
  }
}

// ------------------------------------------------------------------ Click (SHOP-API: Prepare + Complete)
export async function click(s: Salon, f: Record<string, string>): Promise<object> {
  const base = { click_trans_id: Number(f.click_trans_id), merchant_trans_id: f.merchant_trans_id };
  const fail = (error: number, error_note: string) => ({ ...base, error, error_note });
  const { env, db } = s;
  if (!payReady(env).click) return fail(-8, 'Not configured');
  const complete = f.action === '1';
  const sign = createHash('md5').update([f.click_trans_id, f.service_id, env.CLICK_SECRET_KEY, f.merchant_trans_id, complete ? f.merchant_prepare_id : '', f.amount, f.action, f.sign_time].join('')).digest('hex');
  if (f.service_id !== env.CLICK_SERVICE_ID || !safeEqual(sign, f.sign_string ?? '')) return fail(-1, 'SIGN CHECK FAILED!');
  if (f.action !== '0' && !complete) return fail(-3, 'Action not found');

  if (!complete) {
    const old = await db.one<Payment>('payments', `provider=eq.click&provider_tx_id=eq.${encodeURIComponent(f.click_trans_id)}`);
    if (old) return old.state === 1 ? { ...base, merchant_prepare_id: old.id, error: 0, error_note: 'Success' } : fail(old.state === 2 ? -4 : -9, old.state === 2 ? 'Already paid' : 'Transaction cancelled');
    const b = await payable(s, f.merchant_trans_id);
    if (!b) return fail(-5, 'Booking not found or hold expired');
    if (Number(f.amount) !== b.deposit_amount) return fail(-2, 'Incorrect parameter amount');
    await db.patch('payments', `booking_id=eq.${b.id}&provider=eq.click&state=eq.1`, { state: -1, cancelled_at: now() });
    try {
      const x = await db.insert<Payment>('payments', { booking_id: b.id, provider: 'click', provider_tx_id: f.click_trans_id, provider_ref: f.click_paydoc_id, amount: b.deposit_amount });
      await extend(s, b.id);
      return { ...base, merchant_prepare_id: x.id, error: 0, error_note: 'Success' };
    } catch (e) { if (e instanceof DbError && e.pg === '23505') return fail(-4, 'Already paid'); throw e; }
  }

  const x = /^\d+$/.test(f.merchant_prepare_id ?? '')
    ? await db.one<Payment>('payments', `id=eq.${f.merchant_prepare_id}&provider=eq.click&provider_tx_id=eq.${encodeURIComponent(f.click_trans_id)}`) : null;
  if (!x || x.booking_id !== f.merchant_trans_id) return fail(-6, 'Transaction does not exist');
  if (Number(f.amount) !== x.amount) return fail(-2, 'Incorrect parameter amount');
  const drop = async () => { await db.patch('payments', `id=eq.${x.id}&state=eq.1`, { state: -1, cancelled_at: now() }); return fail(-9, 'Transaction cancelled'); };
  if (x.state === 2) return fail(-4, 'Already paid');
  if (Number(f.error) < 0) return drop();
  const r = await db.rpc<string>('perform_payment', { p_payment: x.id });
  if (r === 'already') return fail(-4, 'Already paid');
  if (r === 'gone') return drop(); // Click returns the money when Complete fails
  s.bg(s.announce(x.booking_id));
  return { ...base, merchant_confirm_id: x.id, error: 0, error_note: 'Success' };
}

/** Full refund through Click's merchant API. False = she has to do it by hand. */
export async function reverseClick(env: Env, paymentId: string): Promise<boolean> {
  if (!env.CLICK_MERCHANT_USER_ID || !env.CLICK_SECRET_KEY) return false;
  try {
    const ts = Math.floor(Date.now() / 1000);
    const digest = createHash('sha1').update(`${ts}${env.CLICK_SECRET_KEY}`).digest('hex');
    const r = await fetch(`${env.CLICK_API || 'https://api.click.uz'}/v2/merchant/payment/reversal/${env.CLICK_SERVICE_ID}/${encodeURIComponent(paymentId)}`, {
      method: 'DELETE', headers: { Auth: `${env.CLICK_MERCHANT_USER_ID}:${digest}:${ts}`, accept: 'application/json', 'content-type': 'application/json' } });
    const j: any = await r.json();
    if (j.error_code !== 0) console.error('click reversal', j.error_code, j.error_note);
    return r.ok && j.error_code === 0;
  } catch (e) { console.error('click reversal', e); return false; }
}
