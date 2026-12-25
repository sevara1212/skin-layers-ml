import type { DayHours, DayPlan, Hours, Span } from './types.ts';
import { DAY, MIN, dayOf, dayStart, weekday } from './time.ts';

export interface Busy { s: number; e: number }
export interface SlotRules { bufferMin: number; stepMin: number; noticeMin: number; off: number }
/** Her usual week, plus the days she set by hand. */
export interface Plan { week: Hours[]; days: DayHours[] }

/** Takes start..end out of the list. */
export const cut = (list: Span[], s: number, e: number): Span[] => list.flatMap(([a, z]) => ([[a, Math.min(z, s)], [Math.max(a, e), z]] as Span[]).filter(([x, y]) => x < y));

const usual = (day: string, week: Hours[]): Span[] => { const h = week.find((x) => x.weekday === weekday(day)); return h && !h.is_off ? [[h.start_min, h.end_min]] : []; };
/** When she works on `day`: the hours set for that very day win over the usual week. */
export function hoursOf(day: string, p: Plan): DayPlan {
  const d = p.days.find((x) => x.day === day), u = usual(day, p.week);
  const open = d ? d.spans : u, lunch = d?.lunch ?? null;
  return { open, lunch, spans: lunch ? cut(open, ...lunch) : open, usual: u, own: !!d };
}
/** Sorts spans and joins the ones that touch. Null when something is not a valid span. */
export function cleanSpans(v: unknown): Span[] | null {
  if (!Array.isArray(v) || v.length > 48) return null;
  const out: Span[] = [];
  for (const x of v) if (!Array.isArray(x) || x.length !== 2 || !x.every((n) => Number.isInteger(n) && n >= 0 && n <= 1440) || x[0] >= x[1]) return null;
  for (const [a, z] of [...(v as Span[])].sort((a, b) => a[0] - b[0])) { const last = out.at(-1); if (last && a <= last[1]) last[1] = Math.max(last[1], z); else out.push([a, z]); }
  return out;
}

/**
 * Start times (UTC ms) on `day` where a visit of `durationMin` fits.
 * `busy` holds bookings (their end already includes the buffer) and blocked time.
 * The visit itself must fit inside one open span; the buffer after it may run over.
 */
export function freeSlots(day: string, plan: Plan, busy: Busy[], durationMin: number, r: SlotRules, now: number): number[] {
  if (durationMin <= 0) return [];
  const mid = dayStart(day, r.off), today = busy.filter((b) => b.s < mid + DAY && b.e > mid), starts = new Set<number>();
  for (const [a, z] of hoursOf(day, plan).spans) {
    const open = mid + a * MIN, close = mid + z * MIN, fits = (t: number) => t >= open && t + durationMin * MIN <= close;
    for (let t = open; t < close; t += r.stepMin * MIN) if (fits(t)) starts.add(t);
    // Also offer the moment she becomes free, so days pack without dead gaps.
    for (const b of today) if (b.e % (5 * MIN) === 0 && fits(b.e)) starts.add(b.e);
  }
  return [...starts]
    .filter((t) => t >= now + r.noticeMin * MIN && !today.some((b) => b.s < t + (durationMin + r.bufferMin) * MIN && b.e > t))
    .sort((a, b) => a - b);
}

/** Outside her hours? Used to flag existing bookings after she changes them. */
export function outsideHours(s: number, e: number, plan: Plan, off: number): boolean {
  const day = dayOf(s, off), mid = dayStart(day, off);
  return !hoursOf(day, plan).spans.some(([a, z]) => s >= mid + a * MIN && e <= mid + z * MIN);
}
/** Her hours minus blocked time: what clients read on her page. */
export function openSpans(day: string, plan: Plan, blocks: Busy[], off: number): Span[] {
  const mid = dayStart(day, off);
  let list = hoursOf(day, plan).spans;
  for (const b of blocks) {
    const s = Math.max(0, (b.s - mid) / MIN), e = Math.min(1440, (b.e - mid) / MIN);
    if (e > s) list = cut(list, s, e);
  }
  return list;
}
