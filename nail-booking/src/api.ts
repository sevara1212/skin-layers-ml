import { tg } from './tg.ts';

export class ApiError extends Error { constructor(public code: string) { super(code); } }
type Fn = <T>(method: string, path: string, body?: unknown) => Promise<T>;

const real: Fn = async (method, path, body) => {
  let r: Response;
  try {
    r = await fetch('/api' + path, { method, headers: { authorization: 'tma ' + (tg?.initData ?? ''), ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
  } catch { throw new ApiError('network'); }
  const j: any = await r.json().catch(() => ({ error: 'server' }));
  if (!r.ok) throw new ApiError(j.error ?? 'server');
  return j;
};
let impl = real;
export const useBackend = (f: Fn) => { impl = f; };
export const api: Fn = (m, p, b) => impl(m, p, b);
export const get = <T,>(p: string) => api<T>('GET', p);
export const post = <T,>(p: string, b: unknown = {}) => api<T>('POST', p, b);
