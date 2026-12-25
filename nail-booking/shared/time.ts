// The master lives in one fixed-offset zone (Tashkent has no DST), so local time is UTC + offset.
// Every function takes the offset explicitly: a client's phone may be set to any zone.
export const MIN = 60_000;
export const DAY = 86_400_000;

const shift = (ms: number, off: number) => new Date(ms + off * MIN);
const pad = (n: number) => String(n).padStart(2, '0');

/** "2026-12-25" in the master's zone */
export const dayOf = (ms: number, off: number) => shift(ms, off).toISOString().slice(0, 10);
/** UTC ms of local midnight */
export const dayStart = (day: string, off: number) => Date.parse(day + 'T00:00:00Z') - off * MIN;
export const addDays = (day: string, n: number) => new Date(Date.parse(day + 'T00:00:00Z') + n * DAY).toISOString().slice(0, 10);
/** 0 = Monday */
export const weekday = (day: string) => (new Date(day + 'T00:00:00Z').getUTCDay() + 6) % 7;
export const minutesOf = (ms: number, off: number) => { const d = shift(ms, off); return d.getUTCHours() * 60 + d.getUTCMinutes(); };
export const hhmm = (min: number) => `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;
export const timeOf = (ms: number, off: number) => hhmm(minutesOf(ms, off));
export const isDay = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && !isNaN(Date.parse(s));

const MONTHS_RU = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const WEEK_RU = ['понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота', 'воскресенье'];
const MONTHS_UZ = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
const WEEK_UZ = ['dushanba', 'seshanba', 'chorshanba', 'payshanba', 'juma', 'shanba', 'yakshanba'];

export type Lang = 'ru' | 'uz';
export const longDay = (day: string, lang: Lang = 'ru') => {
  const [, m, d] = day.split('-').map(Number);
  return lang === 'uz' ? `${d}-${MONTHS_UZ[m - 1]}, ${WEEK_UZ[weekday(day)]}` : `${d} ${MONTHS_RU[m - 1]}, ${WEEK_RU[weekday(day)]}`;
};
export const shortDay = (day: string, lang: Lang = 'ru') => {
  const [, m, d] = day.split('-').map(Number);
  return lang === 'uz' ? `${d}-${MONTHS_UZ[m - 1]}` : `${d} ${MONTHS_RU[m - 1]}`;
};
export const weekShort = (day: string, lang: Lang = 'ru') =>
  (lang === 'uz' ? ['Du', 'Se', 'Cho', 'Pa', 'Ju', 'Sha', 'Ya'] : ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'])[weekday(day)];
export const monthShort = (day: string, lang: Lang = 'ru') =>
  (lang === 'uz' ? ['yan', 'fev', 'mar', 'apr', 'may', 'iyn', 'iyl', 'avg', 'sen', 'okt', 'noy', 'dek'] : MONTHS_RU.map((m) => m.slice(0, 3)))[Number(day.slice(5, 7)) - 1];

/** 250000 -> "250 000 сум", with non-breaking spaces */
export const sum = (n: number, lang: Lang = 'ru') =>
  String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0') + '\u00a0' + (lang === 'uz' ? 'so‘m' : 'сум');
export const duration = (min: number, lang: Lang = 'ru') => {
  const h = Math.floor(min / 60), m = min % 60, [H, M] = lang === 'uz' ? ['soat', 'daq'] : ['ч', 'мин'];
  return [h && `${h}\u00a0${H}`, m && `${m}\u00a0${M}`].filter(Boolean).join(' ') || `0\u00a0${M}`;
};
