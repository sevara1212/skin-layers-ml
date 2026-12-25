import type { Env } from './env.ts';

export class DbError extends Error { constructor(public pg: string, msg: string) { super(msg); } }

/** Thin PostgREST client. Plain fetch keeps CPU far below the free plan's 10 ms. */
export class Db {
  constructor(private env: Env) {}

  private async req<T>(method: string, path: string, body?: unknown, prefer = 'return=representation'): Promise<T> {
    const key = this.env.SUPABASE_KEY;
    const headers: Record<string, string> = { apikey: key, 'content-type': 'application/json', prefer };
    if (!key.startsWith('sb_')) headers.authorization = `Bearer ${key}`; // legacy JWT keys
    const r = await fetch(`${this.env.SUPABASE_URL}/rest/v1/${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    const text = await r.text();
    if (!r.ok) {
      let code = String(r.status), msg = text;
      try { const j = JSON.parse(text); code = j.code ?? code; msg = j.message ?? msg; } catch { /* not json */ }
      throw new DbError(code, `db ${method} ${path.split('?')[0]}: ${msg}`);
    }
    return (text ? JSON.parse(text) : null) as T;
  }
  /** q is a PostgREST query string, e.g. "status=eq.held&order=starts_at" */
  all<T>(table: string, q: string) { return this.req<T[]>('GET', `${table}?${q}`); }
  async one<T>(table: string, q: string): Promise<T | null> { return (await this.all<T>(table, q + '&limit=1'))[0] ?? null; }
  async insert<T>(table: string, row: object): Promise<T> { return (await this.req<T[]>('POST', table, row))[0]; }
  async upsert<T>(table: string, row: object | object[], conflict: string): Promise<T[]> {
    return this.req<T[]>('POST', `${table}?on_conflict=${conflict}`, row, 'return=representation,resolution=merge-duplicates');
  }
  /** Returns the rows that matched: conditions in `q` make state changes atomic. */
  patch<T>(table: string, q: string, set: object) { return this.req<T[]>('PATCH', `${table}?${q}`, set); }
  del<T>(table: string, q: string) { return this.req<T[]>('DELETE', `${table}?${q}`); }
  rpc<T>(fn: string, args: object = {}) { return this.req<T>('POST', `rpc/${fn}`, args); }
}
export const isConflict = (e: unknown) => e instanceof DbError && e.pg === '23P01';
