import type { Hours } from './types.ts';
import { DAY, MIN, dayStart, weekday } from './time.ts';

export interface Busy { s: number; e: number }
export interface SlotRules { bufferMin: number; stepMin: number; noticeMin: number; off: number }

/**
 * Start times (UTC ms) on `day` where a visit of `durationMin` fits.
 * `busy` holds bookings (their end already includes the buffer) and blocked time.
 * The visit itself must end by closing time; the buffer after it may run over.
 */
export function freeSlots(day: string, hours: Hours[], busy: Busy[], durationMin: number, r: SlotRules, now: number): number[] {
  const h = hours.find((x) => x.weekday === weekday(day));
  if (!h || h.is_off || durationMin <= 0) return [];
  const mid = dayStart(day, r.off), open = mid + h.start_min * MIN, close = mid + h.end_min * MIN;
  const today = busy.filter((b) => b.s < mid + DAY && b.e > mid);

  const starts = new Set<number>();
  for (let t = open; t < close; t += r.stepMin * MIN) starts.add(t);
  // Also offer the moment she becomes free, so days pack without dead gaps.
  for (const b of today) if (b.e % (5 * MIN) === 0) starts.add(b.e);

  return [...starts]
    .filter((t) => t >= open && t >= now + r.noticeMin * MIN && t + durationMin * MIN <= close
      && !today.some((b) => b.s < t + (durationMin + r.bufferMin) * MIN && b.e > t))
    .sort((a, b) => a - b);
}

/** Outside the weekly schedule? Used to flag existing bookings after she changes her hours. */
export function outsideHours(s: number, e: number, hours: Hours[], off: number): boolean {
  const day = new Date(s + off * MIN).toISOString().slice(0, 10);
  const h = hours.find((x) => x.weekday === weekday(day));
  const mid = dayStart(day, off);
  return !h || h.is_off || s < mid + h.start_min * MIN || e > mid + h.end_min * MIN;
}
