import { ru, type Dict } from './ru.ts';
import { uz } from './uz.ts';
import * as f from '../../shared/time.ts';
import { tg } from '../tg.ts';

export type Lang = f.Lang;
const saved = () => { try { return localStorage.getItem('lang'); } catch { return null; } };
// Live bindings: components read T and lang on every render, so switching needs only a re-render.
export let lang: Lang = 'ru';
export let T: Dict = ru;
let changed = () => {};
export const onLang = (fn: () => void) => { changed = fn; };
export function applyLang(l: Lang) {
  if (l === lang) return;
  lang = l; T = l === 'uz' ? uz : ru;
  document.documentElement.lang = l;
  document.title = l === 'uz' ? 'Manikyurga yozilish' : 'Запись на маникюр';
  try { localStorage.setItem('lang', l); } catch { /* private mode */ }
  changed();
}
applyLang((saved() ?? tg?.initDataUnsafe?.user?.language_code) === 'uz' ? 'uz' : 'ru');

export const money = (n: number) => f.sum(n, lang);
export const dur = (n: number) => f.duration(n, lang);
export const longDay = (d: string) => f.longDay(d, lang);
export const shortDay = (d: string) => f.shortDay(d, lang);
export const weekShort = (d: string) => f.weekShort(d, lang);
export const monthShort = (d: string) => f.monthShort(d, lang);
/** Names carry an optional Uzbek version from the database. */
export const loc = (x: { name: string; name_uz?: string }) => (lang === 'uz' && x.name_uz) || x.name;
export const locCat = (x: { category: string; category_uz?: string }) => (lang === 'uz' && x.category_uz) || x.category;
export const itemNames = (b: { items: { name: string; name_uz?: string }[] }) => b.items.map(loc).join(' + ');
export const errorText = (e: unknown) => T.errors[(e as any)?.code] ?? T.errors.server;
/** "10:00 – 14:00, 16:00 – 20:00" */
export const spansText = (list: [number, number][]) => list.map(([a, z]) => `${f.hhmm(a)}\u00a0–\u00a0${f.hhmm(z)}`).join(', ');
