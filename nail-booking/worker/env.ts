export interface Env {
  APP_URL: string; BOT_USERNAME: string; MASTER_TG_ID: string;
  SUPABASE_URL: string; SUPABASE_KEY: string;
  BOT_TOKEN: string; WEBHOOK_SECRET: string;
  PAYME_MERCHANT_ID?: string; PAYME_KEY?: string;
  CLICK_SERVICE_ID?: string; CLICK_MERCHANT_ID?: string; CLICK_MERCHANT_USER_ID?: string; CLICK_SECRET_KEY?: string;
  /** tests only: point at a fake Telegram / Click */
  TG_API?: string; CLICK_API?: string;
}
export const MASTER = 1; // one master per deployment; the schema already has master_id everywhere
export const payReady = (e: Env) => ({
  payme: !!(e.PAYME_MERCHANT_ID && e.PAYME_KEY),
  click: !!(e.CLICK_SERVICE_ID && e.CLICK_MERCHANT_ID && e.CLICK_SECRET_KEY),
});
/** A failure the person should see; `code` is a key in the app's dictionaries. */
export class AppError extends Error {
  constructor(public code: string, public status: 400 | 401 | 403 | 404 | 409 = 400) { super(code); }
}
