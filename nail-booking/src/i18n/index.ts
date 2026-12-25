import { ru, type Dict } from './ru.ts';
import { uz } from './uz.ts';
import * as f from '../../shared/time.ts';
import { tg } from '../tg.ts';

export const LANGS: f.Lang[] = ['ru'];
export const lang: f.Lang = LANGS.includes('uz') && tg?.initDataUnsafe?.user?.language_code === 'uz' ? 'uz' : 'ru';
export const T: Dict = lang === 'uz' ? { ...ru, ...uz } : ru;

export const money = (n: number) => f.sum(n, lang);
export const dur = (n: number) => f.duration(n, lang);
export const longDay = (d: string) => f.longDay(d, lang);
export const shortDay = (d: string) => f.shortDay(d, lang);
export const weekShort = (d: string) => f.weekShort(d, lang);
export const monthShort = (d: string) => f.monthShort(d, lang);
/** Service names carry an optional Uzbek version from the database. */
export const loc = (x: { name: string; name_uz?: string }) => (lang === 'uz' && x.name_uz) || x.name;
export const locCat = (x: { category: string; category_uz?: string }) => (lang === 'uz' && x.category_uz) || x.category;
export const itemNames = (b: { items: { name: string; name_uz?: string }[] }) => b.items.map(loc).join(' + ');
export const errorText = (e: unknown) => T.errors[(e as any)?.code] ?? T.errors.server;
