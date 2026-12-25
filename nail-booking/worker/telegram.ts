import type { Env } from './env.ts';

const enc = new TextEncoder();
async function hmac(key: ArrayBuffer | Uint8Array, data: string) {
  const k = await crypto.subtle.importKey('raw', key as BufferSource, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return crypto.subtle.sign('HMAC', k, enc.encode(data));
}
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');

export function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

/** Checks Telegram's signature on initData (or on a shared contact) and returns its fields. */
export async function verifySigned(raw: string, token: string, maxAgeSec: number): Promise<Record<string, string> | null> {
  const p = new URLSearchParams(raw), hash = p.get('hash');
  if (!hash) return null;
  p.delete('hash');
  const check = [...p].map(([k, v]) => `${k}=${v}`).sort().join('\n');
  if (!safeEqual(hex(await hmac(await hmac(enc.encode('WebAppData'), token), check)), hash)) return null;
  if (Date.now() / 1000 - Number(p.get('auth_date')) > maxAgeSec) return null;
  return Object.fromEntries(p);
}

export interface TgUser { id: number; first_name?: string; last_name?: string; username?: string; language_code?: string; allows_write_to_pm?: boolean }
export type Button = { text: string } & ({ url: string } | { web_app: { url: string } } | { callback_data: string });
export type Sent = 'ok' | 'blocked' | 'failed';

export class Telegram {
  constructor(private env: Env) {}

  async call(method: string, body: object): Promise<{ ok: boolean; error_code?: number; description?: string; result?: any; parameters?: { retry_after?: number } }> {
    for (let attempt = 0; ; attempt++) {
      try {
        const r = await fetch(`${this.env.TG_API || 'https://api.telegram.org'}/bot${this.env.BOT_TOKEN}/${method}`, {
          method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
        });
        const j: any = await r.json();
        if (j.ok || attempt || (r.status < 500 && r.status !== 429)) return j;
        await new Promise((f) => setTimeout(f, Math.min(j.parameters?.retry_after ?? 1, 5) * 1000));
      } catch (e) {
        if (attempt) return { ok: false, error_code: 0, description: String(e) };
      }
    }
  }

  async send(chat: number | string, text: string, buttons: Button[][] = []): Promise<Sent> {
    const j = await this.call('sendMessage', {
      chat_id: chat, text, parse_mode: 'HTML', link_preview_options: { is_disabled: true },
      ...(buttons.length ? { reply_markup: { inline_keyboard: buttons } } : {}),
    });
    if (j.ok) return 'ok';
    console.error('telegram send', j.error_code, j.description);
    return j.error_code === 403 || /chat not found/.test(j.description ?? '') ? 'blocked' : 'failed';
  }
  answer(id: string, text?: string, alert = false) { return this.call('answerCallbackQuery', { callback_query_id: id, text, show_alert: alert }); }
  /** Replaces an old message so its buttons can't be pressed twice. */
  edit(chat: number, message: number, text: string, buttons: Button[][] = []) {
    return this.call('editMessageText', { chat_id: chat, message_id: message, text, parse_mode: 'HTML', reply_markup: { inline_keyboard: buttons } });
  }
  buttons(chat: number, message: number, buttons: Button[][]) {
    return this.call('editMessageReplyMarkup', { chat_id: chat, message_id: message, reply_markup: { inline_keyboard: buttons } });
  }
}
export const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!);
