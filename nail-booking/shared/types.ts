export type Status = 'held' | 'confirmed' | 'completed' | 'cancelled' | 'no_show';
export type DepositStatus = 'none' | 'pending' | 'paid' | 'awaiting_choice' | 'refund_due' | 'refunded' | 'kept';

export interface Service {
  id: number; name: string; name_uz: string; category: string; category_uz: string;
  duration_min: number; price: number; active: boolean; sort: number;
}
export interface Hours { weekday: number; is_off: boolean; start_min: number; end_min: number }
/** minutes from midnight: [start, end] */
export type Span = [number, number];
export interface DayHours { day: string; spans: Span[]; lunch?: Span | null }
/** One day as she set it: `open` is what she tapped, `spans` is that minus her lunch. */
export interface DayPlan { open: Span[]; lunch: Span | null; spans: Span[]; usual: Span[]; own: boolean }
export interface Item { id: number; name: string; name_uz: string; price: number; duration_min: number }

export interface Profile {
  name: string; name_uz: string; name_gen: string; bio: string; address: string; map_url: string; instagram: string;
  rating: number | null; reviews_count: number | null; 
  /** image addresses, cover first */
  photos: string[];
  tz_offset_min: number; cancel_cutoff_min: number;
  deposit_enabled: boolean; deposit_amount: number;
}
export interface Settings extends Profile {
  buffer_min: number; slot_step_min: number; min_notice_min: number;
  payments_ready: boolean;
  /** she has sent the bot her map pin */
  has_pin: boolean;
  has_video: boolean;
}
export interface Booking {
  id: string; items: Item[]; price: number; starts_at: string; ends_at: string; status: Status;
  hold_expires_at: string | null; deposit_amount: number; deposit_status: DepositStatus;
  cancelled_by: 'client' | 'master' | 'system' | null;
  client_confirmed_at: string | null;
  /** may the client pick another time for it right now */
  can_move: boolean;
  /** cancelling now keeps the deposit with the master */
  late: boolean;
}
export interface MasterBooking extends Booking {
  client: { id: number; name: string; username: string | null; phone: string | null; can_message: boolean };
  master_confirmed_at: string | null;
  reschedule_offered_at: string | null;
  /** overlaps blocked time or falls outside working hours */
  conflict: boolean;
}
export interface Block { id: number; starts_at: string; ends_at: string; note: string }
export interface Client {
  id: number; name: string; username: string | null; phone: string | null; notes: string; can_message: boolean;
  visits: number; no_shows: number; last_visit: string | null;
}
export interface Stats { bookings: number; revenue: number; expected: number; no_shows: number }
export interface Me {
  is_master: boolean; lang: 'ru' | 'uz'; name: string; has_phone: boolean; can_message: boolean;
  profile: Profile; services: Service[]; bookings: Booking[];
  /** her real hours for the next 7 days */
  week: DayHours[];
  pay: { payme: boolean; click: boolean }; bot: string;
  /** visited before: may book further ahead than two weeks */
  returning: boolean;
}
export interface Day { day: string; off: boolean; slots: string[] }
