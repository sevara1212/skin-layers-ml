// End-to-end test: the real Worker (wrangler dev) + real Postgres + PostgREST, with a fake Telegram and Click.
// Needs PostgreSQL 15+ and PostgREST:  PGBIN=/usr/lib/postgresql/16/bin POSTGREST=/path/to/postgrest npm test
import { spawn, execFileSync } from 'node:child_process';
import { createHash, createHmac } from 'node:crypto';
import { createServer } from 'node:http';
import { mkdtempSync, writeFileSync, chmodSync, existsSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const PGBIN = process.env.PGBIN ?? '/usr/lib/postgresql/16/bin', POSTGREST = process.env.POSTGREST ?? 'postgrest';
const [PG, REST, FAKE, APP] = [55432, 55433, 55434, 55435];
const TOKEN = '1:TEST', SECRET = 'hook', JWT = 'x'.repeat(40), PAYME = 'pk:with:colons', CLICK = 'ck';
const kids = [], dir = mkdtempSync(path.join(tmpdir(), 'nail-')); chmodSync(dir, 0o777);
const asPg = (c, a) => (process.getuid?.() === 0 ? ['runuser', ['-u', 'postgres', '--', c, ...a]] : [c, a]);
const run = (c, a, input) => execFileSync(...asPg(c, a), { input, stdio: ['pipe', 'pipe', 'pipe'], cwd: dir }).toString();
const psql = (q) => run(`${PGBIN}/psql`, ['-h', dir, '-p', PG, '-U', 'postgres', '-v', 'ON_ERROR_STOP=1', '-qtA', '-f', '-'], q).trim();
const start = (c, a, o = {}) => { const k = spawn(c, a, { stdio: ['ignore', 'pipe', 'pipe'], detached: true, ...o }); k.log = ''; for (const s of [k.stdout, k.stderr]) s.on('data', (d) => (k.log += d)); kids.push(k); return k; };
const until = async (f, what, ms = 25000) => { const end = Date.now() + ms; for (;;) { try { const r = await f(); if (r) return r; } catch { /* not yet */ } if (Date.now() > end) throw new Error('timed out: ' + what); await new Promise((r) => setTimeout(r, 60)); } };

// ---------------------------------------------------------------- fakes
let sent = [], blocked = new Set(), reversals = [], clickOk = true;
const fake = createServer(async (q, r) => {
  let body = ''; for await (const c of q) body += c;
  if (q.url.startsWith('/rest/v1/')) {
    const { host, connection, 'content-length': _l, 'transfer-encoding': _t, ...h } = q.headers;
    const x = await fetch(`http://127.0.0.1:${REST}/${q.url.slice(9)}`, { method: q.method, headers: h, body: body || undefined });
    r.writeHead(x.status, { 'content-type': 'application/json' }); return r.end(await x.text());
  }
  r.setHeader('content-type', 'application/json');
  if (q.url.includes('/reversal/')) { reversals.push([q.url, q.headers.auth]); return r.end(JSON.stringify({ error_code: clickOk ? 0 : -1 })); }
  const method = q.url.split('/').pop(), j = JSON.parse(body || '{}');
  if (method === 'sendMessage' && blocked.has(String(j.chat_id))) { r.statusCode = 403; return r.end('{"ok":false,"error_code":403,"description":"Forbidden: bot was blocked by the user"}'); }
  sent.push({ method, ...j, chat: String(j.chat_id ?? ''), btn: JSON.stringify(j.reply_markup ?? {}) });
  r.end('{"ok":true,"result":{}}');
});
const msg = (chat, re) => until(() => sent.find((m) => m.chat === String(chat) && re.test(m.text ?? '')), `message to ${chat}: ${re}`, 6000);
const sign = (o) => { const p = new URLSearchParams(o); const s = [...p].map(([k, v]) => `${k}=${v}`).sort().join('\n'); p.set('hash', createHmac('sha256', createHmac('sha256', 'WebAppData').update(TOKEN).digest()).update(s).digest('hex')); return p.toString(); };
const user = (id, name, extra = {}) => ({ id, first_name: name, username: 'u' + id, allows_write_to_pm: true, ...extra });
const init = (u, age = 0) => sign({ user: JSON.stringify(u), auth_date: String(Math.floor(Date.now() / 1000) - age) });
const contact = (id, phone) => sign({ contact: JSON.stringify({ user_id: id, phone_number: phone, first_name: 'x' }), auth_date: String(Math.floor(Date.now() / 1000)) });
const call = async (u, m, p, b, auth) => { const r = await fetch(`http://127.0.0.1:${APP}/api${p}`, { method: m, headers: { authorization: 'tma ' + (auth ?? init(u)), 'content-type': 'application/json' }, body: b ? JSON.stringify(b) : undefined }); return { s: r.status, ...(await r.json().then((j) => (Array.isArray(j) ? { list: j } : j))) }; };
const hook = (b, s = SECRET) => fetch(`http://127.0.0.1:${APP}/tg/webhook`, { method: 'POST', headers: { 'x-telegram-bot-api-secret-token': s, 'content-type': 'application/json' }, body: JSON.stringify(b) });
const press = (u, data) => hook({ callback_query: { id: 'q', from: u, data, message: { message_id: 1, chat: { id: u.id }, text: 'old' } } });
const cron = () => fetch(`http://127.0.0.1:${APP}/cdn-cgi/handler/scheduled`);
const payme = async (method, params, key = PAYME) => (await fetch(`http://127.0.0.1:${APP}/pay/payme`, { method: 'POST', headers: { authorization: 'Basic ' + btoa('Paycom:' + key) }, body: JSON.stringify({ id: 7, method, params }) })).json();
const click = async (o) => { const f = { service_id: '11', action: '0', sign_time: '2026-01-01 00:00:00', error: '0', click_paydoc_id: '900', ...o }; f.sign_string ??= createHash('md5').update(f.click_trans_id + f.service_id + CLICK + f.merchant_trans_id + (f.action === '1' ? f.merchant_prepare_id : '') + f.amount + f.action + f.sign_time).digest('hex'); return (await fetch(`http://127.0.0.1:${APP}/pay/click`, { method: 'POST', body: new URLSearchParams(f) })).json(); };

// ---------------------------------------------------------------- mini test runner
let fails = 0, n = 0;
const ok = (c, name, extra) => { n++; if (!c) { fails++; console.log('  FAIL', name, extra === undefined ? '' : JSON.stringify(extra)); } };
const eq = (a, b, name) => ok(JSON.stringify(a) === JSON.stringify(b), name, { got: a, want: b });
const part = (s) => console.log('•', s);

async function main() {
  mkdirSync(dir + '/w'); 
  run(`${PGBIN}/initdb`, ['-D', dir + '/pg', '-U', 'postgres', '-A', 'trust']);
  start(...asPg(`${PGBIN}/postgres`, ['-D', dir + '/pg', '-p', String(PG), '-k', dir, '-c', 'fsync=off', '-c', 'listen_addresses=127.0.0.1']));
  await until(() => psql('select 1') === '1', 'postgres');
  psql('create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;');
  const { readFileSync } = await import('node:fs');
  psql(readFileSync(root + '/db/schema.sql', 'utf8')); psql(readFileSync(root + '/db/seed.sql', 'utf8'));
  psql(`update masters set address = 'Test 1'; update working_hours set is_off = false, start_min = 600, end_min = 1200;`);
  start(POSTGREST, [], { env: { ...process.env, PGRST_DB_URI: `postgres://postgres@127.0.0.1:${PG}/postgres`, PGRST_DB_SCHEMAS: 'public', PGRST_DB_ANON_ROLE: 'anon', PGRST_JWT_SECRET: JWT, PGRST_SERVER_PORT: String(REST), PGRST_SERVER_HOST: '127.0.0.1' } });
  await new Promise((r) => fake.listen(FAKE, '127.0.0.1', r));
  const b64 = (x) => Buffer.from(x).toString('base64url'), head = b64('{"alg":"HS256","typ":"JWT"}') + '.' + b64('{"role":"service_role"}'), key = head + '.' + createHmac('sha256', JWT).update(head).digest('base64url');
  const vars = { APP_URL: 'https://app.test', BOT_USERNAME: 'bot', MASTER_TG_ID: '1', SUPABASE_URL: `http://127.0.0.1:${FAKE}`, SUPABASE_KEY: key, BOT_TOKEN: TOKEN, WEBHOOK_SECRET: SECRET, TG_API: `http://127.0.0.1:${FAKE}`, CLICK_API: `http://127.0.0.1:${FAKE}`, PAYME_MERCHANT_ID: 'mid', PAYME_KEY: PAYME, CLICK_SERVICE_ID: '11', CLICK_MERCHANT_ID: '22', CLICK_MERCHANT_USER_ID: '33', CLICK_SECRET_KEY: CLICK };
  writeFileSync(dir + '/env', Object.entries(vars).map(([k, v]) => `${k}=${v}`).join('\n'));
  if (!existsSync(root + '/dist')) mkdirSync(root + '/dist');
  const w = start(root + '/node_modules/.bin/wrangler', ['dev', '--port', String(APP), '--ip', '127.0.0.1', '--env-file', dir + '/env', '--persist-to', dir + '/w'], { cwd: root, env: { ...process.env, WRANGLER_SEND_METRICS: 'false', NO_PROXY: '127.0.0.1,localhost', no_proxy: '127.0.0.1,localhost' } });
  globalThis.wlog = () => w.log;
  await until(async () => (await fetch(`http://127.0.0.1:${APP}/api/me`)).status === 401, 'worker', 45000);

  const M = user(1, 'Диёра'), A = user(101, 'Мадина'), B = user(102, 'Севинч'), C = user(103, '<b>Оля</b>');
  if (process.argv.includes('--serve')) {
    const link = (u) => `http://127.0.0.1:${APP}/#tgWebAppVersion=8.0&tgWebAppPlatform=ios&tgWebAppThemeParams=%7B%7D&tgWebAppData=${encodeURIComponent(init(u))}`;
    console.log('client', link(user(101, 'Мадина')) + '\nmaster', link(M) + '\nCtrl+C stops it'); await new Promise(() => {});
  }
  const day = (i) => new Date(Date.now() + 5 * 36e5 + i * 864e5).toISOString().slice(0, 10), at = (i, h, m = 0) => new Date(Date.parse(day(i) + 'T00:00:00Z') - 5 * 36e5 + (h * 60 + m) * 6e4).toISOString();
  const book = async (u, services, t) => { const h = await call(u, 'POST', '/hold', { services, starts_at: t }); if (h.s !== 200) return h; return (await call(u, 'POST', `/bookings/${h.id}/confirm`, { contact: contact(u.id, '998901234' + u.id) })).booking; };
  const slots = async (u, services, i) => (await call(u, 'GET', '/days?services=' + services)).list[i].slots;
  const db = (id, col) => psql(`select ${col} from bookings where id='${id}'`);

  part('access');
  eq((await call(A, 'GET', '/me', null, init(A).replace('%22id%22%3A101', '%22id%22%3A1'))).s, 401, 'forged initData refused');
  eq((await call(A, 'GET', '/me', null, init(A, 90000))).s, 401, 'stale initData refused');
  const me = await call(A, 'GET', '/me');
  ok(!me.is_master && me.services.length === 4 && !me.has_phone, 'client profile; unpriced service hidden', me.services?.length);
  for (const [m, p] of [['GET', '/m/day'], ['GET', '/m/clients'], ['POST', '/m/blocks'], ['PATCH', '/m/settings']]) eq((await call(A, m, p, m === 'GET' ? null : {})).s, 403, 'client blocked from ' + p);
  ok((await call(M, 'GET', '/me')).is_master, 'master recognised');
  eq((await hook({}, 'wrong')).status, 403, 'webhook secret checked');
  eq((await fetch(`http://127.0.0.1:${REST}/clients`)).status, 401, 'anon key cannot read clients');

  part('slots');
  let s = await slots(A, '1', 1);
  eq([s[0], s.at(-1), s.length], [at(1, 10), at(1, 18, 30), 18], '90 min fits 10:00..18:30');
  eq((await call(A, 'GET', '/days?services=1')).list.length, 14, '14 days');
  eq((await call(A, 'POST', '/hold', { services: [1], starts_at: at(1, 10, 7) })).error, 'slot_taken', 'off-grid time refused');
  eq((await call(A, 'POST', '/hold', { services: [1], starts_at: at(15, 10) })).error, 'slot_taken', 'beyond 14 days refused');
  eq((await call(A, 'POST', '/hold', { services: [5], starts_at: at(1, 10) })).error, 'services_changed', 'hidden service refused');

  part('booking');
  const h = await call(A, 'POST', '/hold', { services: [1, 4], starts_at: at(1, 12) });
  eq([h.status, h.price, h.ends_at.slice(0, 16)], ['held', 400000, at(1, 14).slice(0, 16)], 'two services add up');
  s = await slots(B, '1', 1);
  ok(s.includes(at(1, 10)) && !s.includes(at(1, 10, 30)) && !s.includes(at(1, 14)) && s.includes(at(1, 14, 15)), 'hold hides the time, with buffer', s);
  eq((await call(A, 'POST', `/bookings/${h.id}/confirm`, {})).error, 'need_phone', 'phone required');
  eq((await call(A, 'POST', `/bookings/${h.id}/confirm`, { contact: contact(999, '998900000000') })).error, 'need_phone', "someone else's contact refused");
  eq((await call(B, 'GET', `/bookings/${h.id}`)).s, 404, "can't read another client's booking");
  eq((await call(B, 'POST', `/bookings/${h.id}/cancel`)).s, 404, "can't cancel another client's booking");
  sent = [];
  eq((await call(A, 'POST', `/bookings/${h.id}/confirm`, { contact: contact(101, '998901234567') })).booking.status, 'confirmed', 'confirmed');
  const c1 = await msg(101, /Вы записаны/); ok(/400.000/.test(c1.text) && /12:00/.test(c1.text) && /Test 1/.test(c1.text) && /Яндекс Карты/.test(c1.btn) && /Перенести/.test(c1.btn), 'client confirmation', c1);
  const m1 = await msg(1, /Новая запись/); ok(/@u101/.test(m1.text) && /\+998901234567/.test(m1.text) && /m:ok/.test(m1.btn) && /t\.me\/u101/.test(m1.btn), 'master push', m1);
  eq((await slots(A, '1', 1)).includes(at(1, 13)), false, 'booked time hidden');

  part('races');
  const crowd = Array.from({ length: 12 }, (_, i) => user(200 + i, 'R' + i));
  const race = await Promise.all(crowd.map((u, i) => call(u, 'POST', '/hold', { services: [1], starts_at: at(2, 10 + (i % 2), i % 2 ? 0 : 30) })));
  eq(race.filter((r) => r.s === 200).length, 1, '12 overlapping requests, one winner'); ok(race.every((r) => r.s === 200 || r.error === 'slot_taken'), 'losers told politely', race.map((r) => r.error));
  const mix = await Promise.all([...crowd.slice(0, 6).map((u) => call(u, 'POST', '/hold', { services: [1], starts_at: at(3, 12) })), call(M, 'POST', '/m/blocks', { starts_at: at(3, 12), ends_at: at(3, 13) })]);
  eq(mix.at(-1).s, 200, 'block saved during race'); ok(mix.slice(0, 6).filter((r) => r.s === 200).length <= 1, 'at most one hold beat the block');
  psql(`update bookings set status='cancelled', cancelled_by='system' where status='held'`);

  part('blocks and flags');
  let r = await call(M, 'POST', '/m/blocks', { starts_at: at(1, 0), ends_at: at(2, 0) });
  eq(r.conflicts.map((b) => b.id), [h.id], 'existing booking flagged'); eq(db(h.id, 'status'), 'confirmed', 'and not cancelled');
  eq((await slots(B, '1', 1)).length, 0, 'blocked day gone for clients');
  eq((await call(B, 'POST', '/hold', { services: [1], starts_at: at(1, 16) })).error, 'slot_taken', 'blocked time refused');
  const dayv = await call(M, 'GET', '/m/day?day=' + day(1)); ok(dayv.bookings[0].conflict && dayv.blocks.length === 1 && dayv.counts[day(1)] === 1, 'day view');
  eq((await call(M, 'POST', `/m/bookings/${h.id}/confirm`)).master_confirmed_at !== null, true, 'flagged booking can still be confirmed');
  let guard = ''; try { psql(`insert into bookings (master_id, client_id, items, price, starts_at, ends_at, busy_until, status) select 1, id, '[]', 1, '${at(1, 16)}', '${at(1, 17)}', '${at(1, 17)}', 'held' from clients limit 1`); } catch (e) { guard = String(e.stderr); } ok(/slot_blocked/.test(guard), 'database itself refuses a booking over blocked time', guard);
  await call(M, 'DELETE', '/m/blocks/' + dayv.blocks[0].id); ok((await slots(B, '1', 1)).length > 0, 'unblock reopens');

  part('her hours, day by day');
  const min = (x) => x * 60, dayH = (days, spans) => call(M, 'PUT', '/m/day-hours', { days, spans });
  eq((await call(A, 'PUT', '/m/day-hours', { days: [day(5)], spans: [] })).s, 403, 'client cannot change her hours');
  eq((await dayH([day(5), day(6)], [[min(16), min(18)], [min(9), min(11)]])).conflicts, [], 'two days at once');
  s = await slots(B, '1', 5); eq([s[0], s.at(-1), s.length], [at(5, 9), at(5, 16, 30), 4], 'only her two windows, visit fits inside one'); eq((await slots(B, '1', 6)).length, 4, 'second day too');
  eq((await call(B, 'POST', '/hold', { services: [1], starts_at: at(5, 12) })).error, 'slot_taken', 'closed part refused by the server');
  eq((await call(B, 'GET', '/me')).week[5].spans, [[540, 660], [960, 1080]], 'her page shows the real hours');
  const dh = await call(M, 'GET', '/m/day?day=' + day(5)); ok(dh.hours.own && dh.hours.usual[0][0] === 600 && dh.hours.spans.length === 2, 'day view has them', dh.hours);
  eq((await dayH([day(1)], [])).conflicts.map((b) => b.id), [h.id], 'day off flags the booking'); eq(db(h.id, 'status'), 'confirmed', 'and keeps it'); ok((await call(M, 'GET', '/m/day')).off_days.includes(day(1)), 'marked as a day off');
  eq((await dayH([day(1)], [[min(20), min(10)]])).error, 'bad_hours', 'backwards hours refused'); eq((await dayH([day(-2)], [])).error, 'bad_input', 'past refused');
  await call(M, 'PUT', '/m/day-hours', { days: [day(5)], spans: [[600, 1200]], lunch: [780, 840] }); s = await slots(B, '1', 5);
  ok(s.includes(at(5, 11, 30)) && !s.includes(at(5, 12)) && !s.includes(at(5, 13)) && s.includes(at(5, 14)), 'obed closed, visits end before it', s); eq((await call(M, 'PUT', '/m/day-hours', { days: [day(5)], spans: [], lunch: [840, 780] })).error, 'bad_hours', 'backwards obed refused');
  await dayH([day(1), day(5), day(6)], null); eq((await slots(B, '1', 5)).length, 18, 'back to the usual week');

  part('reschedule');
  sent = []; eq((await call(A, 'POST', `/bookings/${h.id}/move`, { starts_at: at(1, 12, 30) })).starts_at.slice(0, 16), at(1, 12, 30).slice(0, 16), 'moves over its own old time'); await msg(1, /перенёс/); await msg(101, /Перенесли/);
  sent = []; eq((await call(M, 'POST', `/m/bookings/${h.id}/offer`)).s, 200, 'offer'); const of = await msg(101, /просит перенести/), picks = JSON.parse(of.btn).inline_keyboard.flat().filter((x) => x.callback_data); ok(picks.length >= 4, 'free slots offered', picks);
  eq(db(h.id, 'status'), 'confirmed', 'old time kept until chosen'); await press(B, picks[1].callback_data); ok(Date.parse(db(h.id, 'starts_at')) === Date.parse(at(1, 12, 30)), 'stranger cannot press it');
  await press(A, picks[1].callback_data); eq(Date.parse(db(h.id, 'starts_at')) / 6e4, Number(picks[1].callback_data.split(':')[2]), 'picked from chat');

  part('reminders');
  const setStart = (id, min) => psql(`update bookings set starts_at=now()+interval '${min} min', ends_at=now()+interval '${min + 90} min', busy_until=now()+interval '${min + 105} min', scheduled_at=now()-interval '3 days' where id='${id}'`);
  setStart(h.id, 59); sent = []; await cron(); const r1 = await msg(101, /Через 1 час/); ok(/у вас маникюр \+ гель-лак \+ дизайн у Диёры, в \d\d:\d\d\. Вы придёте\?/.test(r1.text) && /Да, буду/.test(r1.btn) && /Не смогу/.test(r1.btn) && /Test 1/.test(r1.text) && /yandex/.test(r1.btn), '1h text with address and Yandex', r1.text);
  await cron(); await new Promise((f) => setTimeout(f, 300)); eq(sent.filter((m) => /Через 1 час/.test(m.text)).length, 1, 'sent once');
  await press(A, `c:yes:${h.id}`); ok(db(h.id, 'client_confirmed_at'), '"yes" recorded');
  sent = []; await press(A, `c:no:${h.id}`); await msg(1, /Клиент отменил/); eq(db(h.id, 'status'), 'cancelled', '"can\'t" cancels and reopens');
  const b2 = await book(B, [2], at(4, 11)); setStart(b2.id, 23 * 60); sent = []; await cron(); await msg(102, /Завтра в \d\d:\d\d у вас педикюр у Диёры/);
  const b3 = await book(C, [2], at(4, 15)); setStart(b3.id, 22 * 60 + 200); psql(`update bookings set scheduled_at=now() where id='${b3.id}'`); sent = []; await cron(); await new Promise((f) => setTimeout(f, 200)); eq(sent.filter((m) => /Завтра/.test(m.text)).length, 0, 'no 24h reminder right after booking');
  psql(`delete from bookings where id in ('${b2.id}','${b3.id}')`);

  part('after the visit');
  const v = await book(B, [1], at(4, 11)); setStart(v.id, -100); sent = [];
  eq((await call(M, 'POST', `/m/bookings/${v.id}/complete`)).status, 'completed', 'completed'); ok(/again=/.test((await msg(102, /Спасибо/)).btn), 'thanks with rebook');
  ok((await call(B, 'GET', '/me')).returning, 'returning client'); eq((await call(B, 'POST', '/hold', { services: [1], starts_at: at(21, 11) })).s, 200, 'may book 3 weeks ahead');
  eq((await call(M, 'POST', `/m/bookings/${v.id}/no_show`)).status, 'no_show', 'can correct to no-show');
  const v2 = await book(C, [1], at(4, 11)); setStart(v2.id, -400); await cron(); await until(() => db(v2.id, 'status') === 'completed', 'auto-complete', 4000);
  r = (await call(M, 'GET', '/m/clients')).list; ok(r.find((c) => c.name === 'Севинч')?.no_shows === 1 && r.find((c) => c.name.includes('Оля'))?.visits === 1, 'client list', r);
  const st = await call(M, 'GET', '/m/stats'); ok(st.month && typeof st.today.revenue === 'number', 'stats', st);

  part('digest');
  const d1 = await book(C, [2], at(5, 11));
  psql(`update bookings set starts_at=x.s, ends_at=x.s+interval '75 min', busy_until=x.s+interval '90 min', scheduled_at=now() from (select date_trunc('day', now()+interval '5 hours')-interval '5 hours'+interval '20 hours' as s) x where id='${d1.id}'`);
  const want = Number(psql(`select extract(hour from now() at time zone 'utc')`)); // shift her zone so it is 09:xx for her now
  psql(`update masters set tz_offset_min=${(9 - want) * 60}, last_digest_date=null`); psql(`update bookings set starts_at=now()+interval '2 hours', ends_at=now()+interval '3 hours', busy_until=now()+interval '3 hours', master_confirmed_at=null where id='${d1.id}'`);
  sent = []; await cron(); const dg = await msg(1, /☀️/); ok(/Педикюр, &lt;b&gt;Оля&lt;\/b&gt;/.test(dg.text), 'digest lists the day, names escaped', dg.text);
  await press(A, JSON.parse(dg.btn).inline_keyboard[0][0].callback_data); eq(db(d1.id, 'master_confirmed_at'), '', 'client cannot confirm the day');
  await press(M, JSON.parse(dg.btn).inline_keyboard[0][0].callback_data); ok(db(d1.id, 'master_confirmed_at'), 'one tap confirms the day');
  await cron(); eq(sent.filter((m) => /☀️/.test(m.text)).length, 1, 'digest once a day'); psql(`update masters set tz_offset_min=300; delete from bookings where id='${d1.id}'`);

  part('deposit: Payme');
  eq((await call(M, 'PATCH', '/m/settings', { deposit_enabled: true, deposit_amount: 50000 })).settings.deposit_enabled, true, 'toggle on');
  const dep = async (u, t) => { const x = await call(u, 'POST', '/hold', { services: [1], starts_at: t }); const y = await call(u, 'POST', `/bookings/${x.id}/confirm`, { contact: contact(u.id, '998900000000') }); return { id: x.id, ...y }; };
  let p = await dep(A, at(6, 10)); eq(p.booking.status, 'held', 'waits for money'); eq(atob(p.pay.payme.split('.uz/')[1]).split(';').slice(0, 3), ['m=mid', `ac.booking_id=${p.id}`, 'a=5000000'], 'Payme link in tiyin');
  const acc = { account: { booking_id: p.id }, amount: 5000000 };
  eq((await payme('CheckPerformTransaction', acc, 'bad')).error.code, -32504, 'wrong key'); eq((await payme('CheckPerformTransaction', { ...acc, amount: 1 })).error.code, -31001, 'wrong amount'); eq((await payme('CheckPerformTransaction', { ...acc, account: { booking_id: 'x' } })).error.code, -31050, 'unknown booking');
  eq((await payme('CheckPerformTransaction', acc)).result, { allow: true }, 'allowed');
  const cr = await payme('CreateTransaction', { ...acc, id: 'T1', time: 1000 }); eq([cr.result.state, (await payme('CreateTransaction', { ...acc, id: 'T1', time: 1000 })).result], [1, cr.result], 'create is repeatable');
  eq((await payme('CreateTransaction', { ...acc, id: 'T2', time: 1000 })).error.code, -31099, 'second payment refused');
  sent = []; const pf = await payme('PerformTransaction', { id: 'T1' }); eq(pf.result.state, 2, 'performed'); eq((await payme('PerformTransaction', { id: 'T1' })).result, pf.result, 'perform is repeatable');
  await msg(101, /Депозит 50.000.сум оплачен/); eq(db(p.id, "status||' '||deposit_status"), 'confirmed paid', 'confirmed by payment');
  eq((await payme('GetStatement', { from: 0, to: 2000 })).result.transactions.length, 1, 'statement'); eq((await payme('CheckTransaction', { id: 'nope' })).error.code, -31003, 'unknown transaction');
  sent = []; await call(M, 'POST', `/m/bookings/${p.id}/cancel`); const mc = await msg(101, /Простите/); ok(/Вернуть депозит/.test(mc.btn) && /Выбрать другое время/.test(mc.btn), 'apology with both choices');
  eq((await call(A, 'POST', `/bookings/${p.id}/move`, { starts_at: at(6, 14) })).deposit_status, 'paid', 'deposit follows to the new time');
  await call(M, 'POST', `/m/bookings/${p.id}/cancel`); sent = []; await press(A, `c:rf:${p.id}`); const task = await msg(1, /Верните депозит/); await press(A, `c:rf:${p.id}`); eq(sent.filter((m) => /Верните депозит/.test(m.text)).length, 1, 'one refund task');
  eq((await payme('CancelTransaction', { id: 'T1', reason: 5 })).result.state, -2, 'refund seen from Payme'); await msg(101, /возвращён/); await until(() => db(p.id, 'deposit_status') === 'refunded', 'refunded', 3000); ok(task, 'task sent');

  part('deposit: hold runs out');
  p = await dep(A, at(7, 10)); await payme('CreateTransaction', { account: { booking_id: p.id }, amount: 5000000, id: 'T3', time: 1 }); psql(`update bookings set hold_expires_at=now()-interval '1 min' where id='${p.id}'`);
  const nx = await dep(B, at(7, 10)); eq(nx.booking?.status, 'held', 'expired hold frees the slot'); eq((await payme('PerformTransaction', { id: 'T3' })).error.code, -31008, 'late payment refused, slot stays with the new client');

  part('deposit: Click');
  const ck = { merchant_trans_id: nx.id, amount: '50000', click_trans_id: '555' };
  eq((await click({ ...ck, sign_string: 'bad' })).error, -1, 'bad signature'); eq((await click({ ...ck, amount: '1' })).error, -2, 'wrong amount');
  const pr = await click(ck); eq(pr.error, 0, 'prepare'); sent = []; const co = { ...ck, action: '1', merchant_prepare_id: String(pr.merchant_prepare_id) }; eq((await click(co)).error, 0, 'complete'); eq((await click(co)).error, -4, 'repeat says already paid'); await msg(1, /Новая запись/);
  sent = []; eq((await call(B, 'POST', `/bookings/${nx.id}/cancel`)).deposit_status, 'refund_due', 'early cancel refunds'); await msg(102, /возвращён/); ok(reversals.length === 1 && reversals[0][0].endsWith('/reversal/11/900') && /^33:[0-9a-f]{40}:\d+$/.test(reversals[0][1]), 'Click refunded by API', reversals);

  part('deposit: late cancel, no-show, silence');
  const paid = async (u, t, id) => { const x = await dep(u, t); await click({ merchant_trans_id: x.id, amount: '50000', click_trans_id: id }).then((q) => click({ merchant_trans_id: x.id, amount: '50000', click_trans_id: id, action: '1', merchant_prepare_id: String(q.merchant_prepare_id) })); return x.id; };
  let q = await paid(B, at(8, 10), '601'); setStart(q, 100); eq((await call(B, 'POST', `/bookings/${q}/move`, { starts_at: at(9, 10) })).error, 'cannot_move', 'late move cannot dodge the rule');
  sent = []; await press(B, `c:no:${q}`); eq(db(q, 'status'), 'confirmed', 'asks before losing the deposit'); await press(B, `c:no2:${q}`); eq(db(q, "status||' '||deposit_status"), 'cancelled kept', 'late cancel keeps the deposit');
  q = await paid(B, at(8, 10), '602'); await call(M, 'POST', `/m/bookings/${q}/cancel`); await until(() => db(q, 'deposit_status') === 'awaiting_choice', 'awaiting', 3000); clickOk = false; psql(`update bookings set cancelled_at=now()-interval '25 hours' where id='${q}'`); sent = []; await cron(); await msg(1, /Верните депозит.*[\s\S]*Click/); eq(db(q, 'deposit_status'), 'refund_due', 'silence means refund; API failure becomes a task');
  await press(M, `m:rf:${q}`); eq(db(q, 'deposit_status'), 'refunded', 'master closes the task');
  clickOk = true; q = await paid(B, at(8, 10), '603'); blocked.add('102'); sent = []; await call(M, 'POST', `/m/bookings/${q}/cancel`); await msg(1, /не смог написать/); await until(() => db(q, 'deposit_status') === 'refunded', 'blocked client refunded', 4000);

  part('settings');
  eq((await call(M, 'POST', '/m/services', { name: 'X', duration_min: 30, price: 0, active: true })).error, 'need_price', 'no service without a price');
  const sv = await call(M, 'PUT', '/m/services/5', { name: 'Снятие', category: 'Наращивание и дизайн', duration_min: 30, price: 60000, active: true, sort: 5 }); eq(sv.services.find((x) => x.id === 5).price, 60000, 'price edited'); eq((await call(A, 'GET', '/me')).services.length, 5, 'clients see it');
  const pr2 = await call(M, 'PATCH', '/m/settings', { instagram: 'https://www.instagram.com/diyora.nails/?x=1', rating: '4,9', deposit_enabled: false }); eq([pr2.settings.instagram, pr2.settings.rating], ['diyora.nails', 4.9], 'profile cleaned');
  eq((await call(M, 'PATCH', '/m/settings', { map_url: 'javascript:alert(1)' })).error, 'bad_link', 'bad link refused');
  const hrs = sv.hours.map((x) => ({ ...x, is_off: true })); await book(A, [1], at(10, 10)); eq((await call(M, 'PUT', '/m/hours', { hours: hrs })).conflicts.length, 1, 'day off flags the booking in it'); eq((await slots(A, '1', 11)).length, 0, 'days off close');

  part('uzbek');
  const U = user(105, 'Dilnoza', { language_code: 'uz' }); await call(M, 'PUT', '/m/hours', { hours: hrs.map((x) => ({ ...x, is_off: false })) });
  eq((await call(U, 'GET', '/me')).lang, 'uz', 'Uzbek Telegram starts in Uzbek'); sent = []; const ub = await book(U, [1, 4], at(11, 14));
  const ut = await msg(105, /Siz yozildingiz/); ok(/Manikyur \+ gel-lak \+ Dizayn/.test(ut.text) && /so‘m/.test(ut.text) && !/[А-Яа-я]/.test(ut.text + ut.btn), 'fully Uzbek confirmation', ut.text + ut.btn); await msg(1, /Новая запись[\s\S]*Маникюр/);
  setStart(ub.id, 59); await cron(); const u1 = await msg(105, /1 soatdan keyin/); ok(/Diyora sizni kutadi: manikyur \+ gel-lak \+ dizayn\. Kelasizmi\?/.test(u1.text), 'Uzbek reminder', u1.text);
  await press(M, 'l:uz'); sent = []; await call(U, 'POST', `/bookings/${ub.id}/cancel`); ok(!/[А-Яа-я]/.test((await msg(1, /Mijoz yozuvni bekor qildi/)).text), 'master can use Uzbek too');
  eq((await call(U, 'POST', '/lang', { lang: 'ru' })).s, 200, 'switch'); eq([(await call(U, 'GET', '/me')).lang, (await call(M, 'GET', '/me')).lang], ['ru', 'uz'], 'languages are separate'); eq((await call(U, 'POST', '/lang', { lang: 'xx' })).s, 400, 'unknown language refused'); await call(M, 'POST', '/lang', { lang: 'ru' });

  part('location');
  const venue = (chat) => until(() => sent.find((m) => m.method === 'sendVenue' && m.chat === String(chat)), 'pin to ' + chat, 6000), say = (u, o) => hook({ message: { chat: { id: u.id, type: 'private' }, from: u, ...o } });
  sent = []; await say(A, { text: '/location' }); ok(/Test 1/.test((await msg(101, /📍/)).text), 'address in words before she sends a pin');
  await say(A, { location: { latitude: 1, longitude: 2 } }); eq(psql('select lat is null from masters'), 't', 'a client cannot move the pin');
  sent = []; await say(M, { location: { latitude: 41.3, longitude: 69.25 } }); eq((await venue(1)).latitude, 41.3, 'pin saved and shown to her'); ok((await call(M, 'GET', '/m/settings')).settings.has_pin, 'settings know');
  await say(A, { video: { file_id: 'bad' } }); eq(psql('select route_video is null from masters'), 't', 'a client cannot set the video'); await say(M, { video: { file_id: 'way' } }); await msg(1, /Видео сохранено/);
  sent = []; const lb = await book(A, [2], at(12, 11)); const vn = await venue(101); ok(vn.address === 'Test 1' && /yandex\.uz\/maps\/\?pt=69\.25,41\.3/.test(vn.btn), 'pin and Yandex link after booking', vn); await until(() => sent.find((m) => m.method === 'sendVideo' && m.chat === '101' && m.video === 'way'), 'video', 6000); eq(sent.filter((m) => m.chat === '101').map((m) => m.method), ['sendMessage', 'sendVenue', 'sendVideo'], 'confirmation, pin, video, in this order');
  sent = []; await press(A, 'w'); await venue(101); await until(() => sent.find((m) => m.method === 'sendVideo'), 'video on request', 6000); await call(M, 'PATCH', '/m/settings', { address: 'New 2' }); eq((await call(M, 'GET', '/m/settings')).settings.has_pin, false, 'new address drops the old pin'); await msg(1, /Адрес изменился/); eq(psql('select route_video is null from masters'), 't', 'and the old video'); await say(M, { video_note: { file_id: 'round' } }); eq(psql('select route_video from masters'), 'video_note:round', 'round video works'); await press(A, 'm:vd'); eq(psql('select route_video is null from masters'), 'f', 'only she can remove it'); await press(M, 'm:vd'); eq(psql('select route_video is null from masters'), 't', 'removed'); await call(A, 'POST', `/bookings/${lb.id}/cancel`);

  part('bot');
  sent = []; await hook({ message: { chat: { id: 104, type: 'private' }, from: user(104, 'Нигора'), text: '/start' } }); ok(/web_app/.test((await msg(104, /Здравствуйте, Нигора/)).btn), 'start');
  await hook({ message: { chat: { id: 104, type: 'private' }, from: user(104, 'Нигора'), contact: { phone_number: '998901112233', user_id: 104 } } }); ok((await call(user(104, 'Нигора'), 'GET', '/me')).has_phone, 'phone through chat');
  await hook({ message: { chat: { id: 104, type: 'private' }, from: user(104, 'Нигора'), photo: [{ file_id: 'evil', width: 90 }] } }); eq((await call(A, 'GET', '/me')).profile.photos[0], '/photos/1.jpg', 'only the master adds photos; starter ones shown');
  await hook({ message: { chat: { id: 1, type: 'private' }, from: M, photo: [{ file_id: 'pic', width: 800 }] } }); await hook({ message: { chat: { id: 1, type: 'private' }, from: M, photo: [{ file_id: 'pic2', width: 800 }] } });
  const ph = (await call(A, 'GET', '/me')).profile.photos; eq(ph.length, 2, 'her photos replace the starter ones'); const pid = ph[1].split('/').pop();
  eq((await call(A, 'DELETE', '/m/photos/' + pid)).s, 403, 'client cannot delete photos');
  eq((await call(M, 'POST', `/m/photos/${pid}/cover`)).settings.photos[0], ph[1], 'choose the cover'); eq((await call(M, 'DELETE', '/m/photos/' + pid)).settings.photos, [ph[0]], 'delete a photo');
}

const stop = () => { for (const k of kids) try { process.kill(-k.pid, 'SIGTERM'); } catch { /* gone */ } };
for (const g of ['SIGINT', 'SIGTERM']) process.on(g, () => { stop(); process.exit(1); }); // never leave Postgres behind
let code = 1;
try { await main(); console.log(fails ? `\n${fails} of ${n} checks failed` : `\n${n} checks passed`); code = fails ? 1 : 0; }
catch (e) { console.error(e); console.error((globalThis.wlog?.() ?? '').slice(-3000)); }
if (fails) console.error((globalThis.wlog?.() ?? '').split('\n').filter((l) => /rror/.test(l)).slice(-20).join('\n'));
stop();
fake.close(); setTimeout(() => process.exit(code), 300);
