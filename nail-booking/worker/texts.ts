import { type Lang, longDay, shortDay, sum } from '../shared/time.ts';
import { esc } from './telegram.ts';

// Every word the bot says. Uzbek: fill in `uz` below; anything missing falls back to Russian.
export interface When { day: string; time: string; what: string }
const at = (w: When) => `<b>${longDay(w.day)}, ${w.time}</b>`;
/** "Маникюр + Дизайн" -> "маникюр + дизайн", mid-sentence */
const low = (s: string) => esc(s.replace(/(^|\+ )(\S)/g, (_, a, b) => a + b.toLowerCase()));

const ru = {
  // ---- buttons
  b_book: 'Записаться', b_cabinet: 'Открыть кабинет', b_map: 'Как добраться', b_move: 'Перенести',
  b_yes: '✓ Да, буду', b_no: 'Не смогу', b_cancel_anyway: 'Отменить запись', b_keep: 'Всё-таки приду',
  b_other_time: 'Выбрать другое время', b_refund: 'Вернуть депозит', b_again: 'Записаться через 3 недели',
  b_confirm: '✓ Подтвердить', b_message: 'Написать', b_confirm_day: '✓ Подтвердить день', b_refunded: 'Депозит возвращён',
  b_more_times: 'Другое время',

  // ---- to the client
  hello: (name: string, by: string) => `Здравствуйте, ${esc(name)}! 💅\nЗапись к мастеру ${esc(by)} занимает меньше минуты.`,
  booked: (w: When, price: number, address: string, deposit: number) =>
    `Вы записаны 🤍\n\n${esc(w.what)}\n${at(w)}\n${sum(price)}${deposit ? `\nДепозит ${sum(deposit)} оплачен` : ''}${address ? `\n\n📍 ${esc(address)}` : ''}`,
  moved: (w: When, address: string) => `Перенесли 🤍\n\n${esc(w.what)}\n${at(w)}${address ? `\n\n📍 ${esc(address)}` : ''}`,
  remind24: (w: When, by: string) => `Завтра в ${w.time} у вас ${low(w.what)} у ${esc(by)}. Вы придёте?`,
  remind1: (w: When, by: string) => `Через 1 час у вас ${low(w.what)} у ${esc(by)}, в ${w.time}. Вы придёте?`,
  see_you: 'Отлично, ждём вас 🤍',
  late_warning: (deposit: number) => `До визита осталось мало времени, поэтому депозит ${sum(deposit)} не вернётся. Отменить запись?`,
  you_cancelled: (refund: number, kept: number) =>
    'Запись отменена.' + (refund ? ` Депозит ${sum(refund)} вернём полностью.` : kept ? ` Депозит ${sum(kept)} остаётся у мастера.` : ' Будем рады видеть вас в другой раз.'),
  master_cancelled: (w: When, by: string, deposit: number) =>
    `Простите, пожалуйста: ${esc(by)} не сможет принять вас ${shortDay(w.day)} в ${w.time} 😔\n\n${deposit
      ? `Выберите другое время, депозит ${sum(deposit)} перейдёт туда. Или вернём его полностью.` : 'Выберите другое удобное время.'}`,
  offer: (w: When, by: string) => `${esc(by)} просит перенести вашу запись:\n${esc(w.what)}, ${shortDay(w.day)} в ${w.time}.\n\nКакое время вам удобно? Пока вы не выбрали, прежнее время за вами.`,
  refund_started: (n: number) => `Хорошо, вернём депозит ${sum(n)} полностью. Напишем, когда деньги отправлены.`,
  refunded: (n: number) => `Депозит ${sum(n)} возвращён. Деньги придут на вашу карту.`,
  thanks: 'Спасибо, что пришли! 🤍\nЗаписать вас снова через 3 недели?',
  slot_gone: 'Это время уже заняли. Выберите другое.',
  outdated: 'Эта запись уже изменилась.',
  phone_saved: 'Спасибо, номер сохранён.',
  client_hint: 'Записаться, перенести или отменить можно здесь:',

  // ---- to the master
  m_hello: 'Это ваш кабинет: записи, клиенты, цены и часы работы.\n\nЧтобы поменять фото профиля, просто отправьте его сюда.',
  m_new: (w: When, who: string, price: number, deposit: number) => `💅 <b>Новая запись</b>\n\n${at(w)}\n${esc(w.what)}, ${sum(price)}${deposit ? `\nДепозит ${sum(deposit)} оплачен` : ''}\n\n${who}`,
  m_moved: (w: When, who: string) => `🔁 <b>Клиент перенёс запись</b>\n\nТеперь ${at(w)}\n${esc(w.what)}\n\n${who}`,
  m_cancelled: (w: When, who: string, kept: number) => `✖️ <b>Клиент отменил запись</b>\n\n${at(w)}\n${esc(w.what)}\n\n${who}\n\nВремя снова свободно.${kept ? ` Депозит ${sum(kept)} остаётся у вас.` : ''}`,
  m_unreachable: (who: string) => `Бот не смог написать клиенту. Свяжитесь, пожалуйста, сами:\n\n${who}`,
  m_refund: (n: number, who: string, provider: string) => `💸 <b>Верните депозит ${sum(n)}</b>\n\n${who}\n\nСделайте возврат в кабинете ${provider} и нажмите кнопку.`,
  m_refund_done: (n: number) => `Депозит ${sum(n)} возвращён клиенту.`,
  m_digest: (day: string, lines: string[]) => `☀️ <b>${longDay(day)}</b>\n\n${lines.join('\n')}`,
  m_acked: 'Подтверждено', m_day_acked: 'День подтверждён',
  m_photo: 'Фото профиля обновлено.',
  yourId: (id: number) => `Ваш Telegram ID: <code>${id}</code>`,
};
export type Texts = typeof ru;
const uz: Partial<Texts> = {};
export const texts = (lang: Lang): Texts => (lang === 'uz' ? { ...ru, ...uz } : ru);
