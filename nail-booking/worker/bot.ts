import { MAX_PHOTOS, byName, type Salon } from './booking.ts';
import { AppError, MASTER } from './env.ts';
import { texts } from './texts.ts';
import { MIN } from '../shared/time.ts';
import { esc, type TgUser } from './telegram.ts';

interface Update {
  message?: { chat: { id: number; type: string }; from?: TgUser; text?: string; location?: { latitude: number; longitude: number }; video?: { file_id: string }; video_note?: { file_id: string }; photo?: { file_id: string; width: number }[]; contact?: { phone_number: string; user_id?: number } };
  callback_query?: { id: string; from: TgUser; data?: string; message?: { message_id: number; chat: { id: number }; text?: string; } };
}

export async function onUpdate(s: Salon, u: Update) {
  if (u.message?.chat.type === 'private' && u.message.from) return onMessage(s, u.message, u.message.from);
  if (u.callback_query?.message) return onButton(s, u.callback_query, u.callback_query.message);
}

export const normPhone = (p: string) => '+' + p.replace(/\D/g, '');

/** Offers the other language, written in that language. */
const langBtn = (now: 'ru' | 'uz') => (now === 'uz' ? { text: '🌐 Русский', callback_data: 'l:ru' } : { text: '🌐 O‘zbekcha', callback_data: 'l:uz' });

async function onMessage(s: Salon, msg: NonNullable<Update['message']>, from: TgUser) {
  const chat = msg.chat.id, m = await s.master(), M = texts(m.lang);
  if (msg.text?.startsWith('/id')) return s.tg.send(chat, M.yourId(from.id)); // for the setup guide
  const asksPlace = /^\/(location|address)\b/.test(msg.text ?? '');
  if (s.isMaster(from.id)) {
    if (msg.location) {
      const { latitude: lat, longitude: lng } = msg.location;
      await s.db.patch('masters', `id=eq.${MASTER}`, { lat, lng });
      await s.tg.send(chat, M.m_place);
      return s.sendPlace(chat, { ...m, lat, lng }, m.lang);
    }
    const film = msg.video ? `video:${msg.video.file_id}` : msg.video_note ? `video_note:${msg.video_note.file_id}` : '';
    if (film) {
      await s.db.patch('masters', `id=eq.${MASTER}`, { route_video: film });
      return s.tg.send(chat, M.m_video, [[{ text: M.b_video_off, callback_data: 'm:vd' }]]);
    }
    if (asksPlace) { await s.sendPlace(chat, m, m.lang); return s.sendRoute(chat, m, m.lang); }
    if (msg.photo) {
      const best = msg.photo.filter((p) => p.width <= 1280).at(-1) ?? msg.photo[0];
      if ((await s.photos()).length >= MAX_PHOTOS) return s.tg.send(chat, M.m_photo_full(MAX_PHOTOS), [[s.app(M.b_cabinet, '')]]);
      await s.db.insert('photos', { master_id: MASTER, file_id: best.file_id });
      return s.tg.send(chat, M.m_photo, [[s.app(M.b_cabinet, '')]]);
    }
    return s.tg.send(chat, M.m_hello, [[s.app(M.b_cabinet, '')], [langBtn(m.lang)]]);
  }
  const c = await s.client({ ...from, allows_write_to_pm: true }), t = texts(c.lang);
  // Fallback path for the phone: Telegram also posts the shared contact into this chat.
  if (msg.contact) {
    if (msg.contact.user_id !== from.id) return;
    const known = !!c.phone;
    await s.db.patch('clients', `id=eq.${c.id}`, { phone: normPhone(msg.contact.phone_number) });
    return known ? undefined : s.tg.send(chat, t.phone_saved);
  }
  if (asksPlace) { await s.sendPlace(chat, m, c.lang); return s.sendRoute(chat, m, c.lang); }
  const start = msg.text?.startsWith('/start');
  return s.tg.send(chat, start ? t.hello(from.first_name ?? '', byName(m, c.lang)) : t.client_hint, [[s.app(t.b_book, '')], [{ text: t.b_where, callback_data: 'w' }], ...(start ? [[langBtn(c.lang)]] : [])]);
}

async function onButton(s: Salon, q: NonNullable<Update['callback_query']>, msg: { message_id: number; chat: { id: number }; text?: string }) {
  const [a, b1, b2] = (q.data ?? '').split(':'), chat = msg.chat.id, mid = msg.message_id;
  const strip = () => s.tg.buttons(chat, mid, []);
  const m = await s.master(), T = texts(m.lang);
  try {
    if (a === 'l' && (b1 === 'ru' || b1 === 'uz')) {
      await s.setLang(q.from, b1);
      const t = texts(b1), her = s.isMaster(q.from.id);
      await s.tg.edit(chat, mid, her ? t.m_hello : t.hello(q.from.first_name ?? '', byName(m, b1)), [[s.app(her ? t.b_cabinet : t.b_book, '')], ...(her ? [] : [[{ text: t.b_where, callback_data: 'w' }]]), [langBtn(b1)]]);
      return s.tg.answer(q.id);
    }
    if (a === 'w') { const { lang } = await s.client(q.from); await s.sendPlace(chat, m, lang); await s.sendRoute(chat, m, lang); return s.tg.answer(q.id); }
    if (a === 'm') {
      if (!s.isMaster(q.from.id)) return s.tg.answer(q.id);
      if (b1 === 'day') { await s.ackDay(b2); await strip(); return s.tg.answer(q.id, T.m_day_acked); }
      if (b1 === 'vd') { await s.db.patch('masters', `id=eq.${MASTER}`, { route_video: null }); await strip(); return s.tg.answer(q.id, T.m_video_off); }
      const b = await s.booking(b2);
      if (b1 === 'rf') { const ok = await s.markRefunded(b); await strip(); return s.tg.answer(q.id, ok ? T.m_acked : T.outdated); }
      const ok = (await s.ack(b.id)).length > 0;
      const c = b.clients, url = c.username ? `https://t.me/${c.username}` : c.phone ? `https://t.me/${c.phone}` : '';
      await s.tg.buttons(chat, mid, url ? [[{ text: T.b_message, url }]] : []);
      return s.tg.answer(q.id, ok ? T.m_acked : T.outdated, !ok);
    }

    const id = a === 'rs' ? b1 : b2, b = await s.own(id, q.from.id), t = texts(b.clients.lang);
    if (a === 'rs') {
      try { await s.move(b, Number(b2) * MIN); await strip(); return s.tg.answer(q.id); }
      catch (e) {
        if (!(e instanceof AppError)) throw e;
        // Keep "other time" available when this one is taken.
        if (e.code === 'slot_taken') await s.tg.buttons(chat, mid, [[s.app(t.b_more_times, `r=${id}`)]]); else await strip();
        return s.tg.answer(q.id, e.code === 'slot_taken' ? t.slot_gone : t.outdated, true);
      }
    }
    const live = b.status === 'confirmed' && Date.parse(b.starts_at) > Date.now();
    if (b1 === 'rf') {
      const ok = await s.refund(b);
      await strip();
      return ok ? (await s.tg.send(chat, t.refund_started(b.deposit_amount)), s.tg.answer(q.id)) : s.tg.answer(q.id, t.outdated, true);
    }
    if (!live) { await strip(); return s.tg.answer(q.id, t.outdated, true); }
    if (b1 === 'yes' || b1 === 'keep') {
      await s.db.patch('bookings', `id=eq.${id}&status=eq.confirmed`, { client_confirmed_at: new Date().toISOString() });
      await s.tg.edit(chat, mid, `${esc(msg.text ?? '')}\n\n${t.see_you}`, [s.mapBtn(m, b.clients.lang)].filter((x) => x.length));
      return s.tg.answer(q.id);
    }
    // "Не смогу": one extra question only when it would cost them the deposit.
    if (b1 === 'no' && b.deposit_status === 'paid' && (await s.view(b)).late) {
      await s.tg.edit(chat, mid, t.late_warning(b.deposit_amount), [[{ text: t.b_keep, callback_data: `c:keep:${id}` }], [{ text: t.b_cancel_anyway, callback_data: `c:no2:${id}` }]]);
      return s.tg.answer(q.id);
    }
    if (b1 === 'no' || b1 === 'no2') {
      const r = await s.cancelByClient(b);
      await s.tg.edit(chat, mid, t.you_cancelled(r.deposit_status === 'refund_due' ? b.deposit_amount : 0, r.deposit_status === 'kept' ? b.deposit_amount : 0), [[s.app(t.b_other_time, `again=${id}`)]]);
      return s.tg.answer(q.id);
    }
  } catch (e) {
    if (!(e instanceof AppError)) throw e;
    return s.tg.answer(q.id, T.outdated, true);
  }
}
