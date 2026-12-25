import { type Lang, longDay, shortDay, sum } from '../shared/time.ts';
import { esc } from './telegram.ts';

// Every word the bot says, in Russian and Uzbek.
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
  m_hello: 'Это ваш кабинет: записи, клиенты, цены и часы работы.\n\nЧтобы добавить фото своих работ, просто отправьте их сюда.',
  m_new: (w: When, who: string, price: number, deposit: number) => `💅 <b>Новая запись</b>\n\n${at(w)}\n${esc(w.what)}, ${sum(price)}${deposit ? `\nДепозит ${sum(deposit)} оплачен` : ''}\n\n${who}`,
  m_moved: (w: When, who: string) => `🔁 <b>Клиент перенёс запись</b>\n\nТеперь ${at(w)}\n${esc(w.what)}\n\n${who}`,
  m_cancelled: (w: When, who: string, kept: number) => `✖️ <b>Клиент отменил запись</b>\n\n${at(w)}\n${esc(w.what)}\n\n${who}\n\nВремя снова свободно.${kept ? ` Депозит ${sum(kept)} остаётся у вас.` : ''}`,
  m_no_reminders: '⚠️ Бот не может писать этому клиенту, напоминания не придут.',
  m_unreachable: (who: string) => `Бот не смог написать клиенту. Свяжитесь, пожалуйста, сами:\n\n${who}`,
  m_refund: (n: number, who: string, provider: string) => `💸 <b>Верните депозит ${sum(n)}</b>\n\n${who}\n\nСделайте возврат в кабинете ${provider} и нажмите кнопку.`,
  m_refund_done: (n: number) => `Депозит ${sum(n)} возвращён клиенту.`,
  m_digest: (day: string, lines: string[]) => `☀️ <b>${longDay(day)}</b>\n\n${lines.join('\n')}`,
  m_acked: 'Подтверждено', m_day_acked: 'День подтверждён',
  m_photo: 'Фото добавлено на вашу страницу.', m_photo_full: (n: number) => `На странице уже ${n} фото. Удалите лишние в кабинете: Настройки → Фото.`,
  yourId: (id: number) => `Ваш Telegram ID: <code>${id}</code>`,
};
export type Texts = typeof ru;

const atUz = (w: When) => `<b>${longDay(w.day, 'uz')}, ${w.time}</b>`, som = (n: number) => sum(n, 'uz');
const uz: Texts = {
  b_book: 'Yozilish', b_cabinet: 'Kabinetni ochish', b_map: 'Qanday borish mumkin', b_move: 'Vaqtni o‘zgartirish',
  b_yes: '✓ Ha, boraman', b_no: 'Bora olmayman', b_cancel_anyway: 'Yozuvni bekor qilish', b_keep: 'Baribir boraman',
  b_other_time: 'Boshqa vaqt tanlash', b_refund: 'Depozitni qaytarish', b_again: '3 haftadan keyin yozilish',
  b_confirm: '✓ Tasdiqlash', b_message: 'Yozish', b_confirm_day: '✓ Kunni tasdiqlash', b_refunded: 'Depozit qaytarildi',
  b_more_times: 'Boshqa vaqt',

  hello: (name, by) => `Assalomu alaykum, ${esc(name)}! 💅\nUsta ${esc(by)} qabuliga yozilish bir daqiqadan kam vaqt oladi.`,
  booked: (w, price, address, deposit) => `Siz yozildingiz 🤍\n\n${esc(w.what)}\n${atUz(w)}\n${som(price)}${deposit ? `\nDepozit ${som(deposit)} to‘langan` : ''}${address ? `\n\n📍 ${esc(address)}` : ''}`,
  moved: (w, address) => `Vaqt o‘zgartirildi 🤍\n\n${esc(w.what)}\n${atUz(w)}${address ? `\n\n📍 ${esc(address)}` : ''}`,
  remind24: (w, by) => `Ertaga soat ${w.time} da ${esc(by)} sizni kutadi: ${low(w.what)}. Kelasizmi?`,
  remind1: (w, by) => `1 soatdan keyin, soat ${w.time} da ${esc(by)} sizni kutadi: ${low(w.what)}. Kelasizmi?`,
  see_you: 'Ajoyib, sizni kutamiz 🤍',
  late_warning: (deposit) => `Tashrifga oz vaqt qoldi, shuning uchun depozit ${som(deposit)} qaytarilmaydi. Yozuv bekor qilinsinmi?`,
  you_cancelled: (refund, kept) => 'Yozuv bekor qilindi.' + (refund ? ` Depozit ${som(refund)} to‘liq qaytariladi.` : kept ? ` Depozit ${som(kept)} ustada qoladi.` : ' Sizni boshqa safar kutib qolamiz.'),
  master_cancelled: (w, by, deposit) => `Uzr so‘raymiz: ${esc(by)} sizni ${shortDay(w.day, 'uz')} soat ${w.time} da qabul qila olmaydi 😔\n\n${deposit
    ? `Boshqa vaqt tanlang, depozit ${som(deposit)} o‘sha yozuvga o‘tadi. Yoki uni to‘liq qaytaramiz.` : 'O‘zingizga qulay boshqa vaqtni tanlang.'}`,
  offer: (w, by) => `${esc(by)} yozuvingizni boshqa vaqtga ko‘chirishni so‘rayapti:\n${esc(w.what)}, ${shortDay(w.day, 'uz')}, soat ${w.time}.\n\nQaysi vaqt sizga qulay? Tanlamaguningizcha avvalgi vaqt sizda qoladi.`,
  refund_started: (n) => `Yaxshi, depozit ${som(n)} to‘liq qaytariladi. Pul yuborilganda xabar beramiz.`,
  refunded: (n) => `Depozit ${som(n)} qaytarildi. Pul kartangizga tushadi.`,
  thanks: 'Kelganingiz uchun rahmat! 🤍\nSizni 3 haftadan keyin yana yozib qo‘yaylikmi?',
  slot_gone: 'Bu vaqt band bo‘lib qoldi. Boshqasini tanlang.',
  outdated: 'Bu yozuv allaqachon o‘zgargan.',
  phone_saved: 'Rahmat, raqamingiz saqlandi.',
  client_hint: 'Yozilish, vaqtni o‘zgartirish yoki bekor qilish shu yerda:',

  m_hello: 'Bu sizning kabinetingiz: yozuvlar, mijozlar, narxlar va ish vaqti.\n\nIshlaringiz rasmini qo‘shish uchun uni shu yerga yuboring.',
  m_new: (w, who, price, deposit) => `💅 <b>Yangi yozuv</b>\n\n${atUz(w)}\n${esc(w.what)}, ${som(price)}${deposit ? `\nDepozit ${som(deposit)} to‘langan` : ''}\n\n${who}`,
  m_moved: (w, who) => `🔁 <b>Mijoz vaqtni o‘zgartirdi</b>\n\nEndi ${atUz(w)}\n${esc(w.what)}\n\n${who}`,
  m_cancelled: (w, who, kept) => `✖️ <b>Mijoz yozuvni bekor qildi</b>\n\n${atUz(w)}\n${esc(w.what)}\n\n${who}\n\nBu vaqt yana bo‘sh.${kept ? ` Depozit ${som(kept)} sizda qoladi.` : ''}`,
  m_no_reminders: '⚠️ Bot bu mijozga yoza olmaydi, eslatmalar bormaydi.',
  m_unreachable: (who) => `Bot mijozga yoza olmadi. Iltimos, o‘zingiz bog‘laning:\n\n${who}`,
  m_refund: (n, who, provider) => `💸 <b>Depozitni qaytaring: ${som(n)}</b>\n\n${who}\n\n${provider} kabinetida pulni qaytaring va tugmani bosing.`,
  m_refund_done: (n) => `Depozit ${som(n)} mijozga qaytarildi.`,
  m_digest: (day, lines) => `☀️ <b>${longDay(day, 'uz')}</b>\n\n${lines.join('\n')}`,
  m_acked: 'Tasdiqlandi', m_day_acked: 'Kun tasdiqlandi',
  m_photo: 'Rasm sahifangizga qo‘shildi.', m_photo_full: (n) => `Sahifada allaqachon ${n} ta rasm bor. Ortiqchasini kabinetda o‘chiring: Sozlamalar → Rasmlar.`,
  yourId: (id) => `Sizning Telegram ID: <code>${id}</code>`,
};
export const texts = (lang: Lang): Texts => (lang === 'uz' ? uz : ru);
