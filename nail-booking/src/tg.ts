/** Telegram's web app object, or null in an ordinary browser. */
const raw = (window as any).Telegram?.WebApp;
export const tg: any = raw?.initData ? raw : null;

const has = (v: string) => !!tg?.isVersionAtLeast?.(v);

export function initTelegram() {
  if (!tg) return;
  tg.ready();
  tg.expand();
  if (has('7.7')) tg.disableVerticalSwipes(); // a scroll down must not close the app mid-booking
  const theme = () => {
    document.documentElement.dataset.theme = tg.colorScheme === 'dark' ? 'dark' : 'light';
    const css = getComputedStyle(document.documentElement), bg = css.getPropertyValue('--bg').trim();
    if (/^#[0-9a-f]{6}$/i.test(bg)) { if (has('6.9')) tg.setHeaderColor(bg); if (has('6.1')) tg.setBackgroundColor(bg); if (has('7.10')) tg.setBottomBarColor(bg); }
  };
  theme();
  tg.onEvent('themeChanged', theme);
}

export const tap = () => { if (has('6.1')) tg.HapticFeedback.selectionChanged(); };
export const buzz = (k: 'success' | 'error') => { if (has('6.1')) tg.HapticFeedback.notificationOccurred(k); };

export function openUrl(url: string) {
  if (tg && /^https:\/\/t\.me\//.test(url)) tg.openTelegramLink(url);
  else if (tg) tg.openLink(url);
  else window.open(url, '_blank', 'noopener');
}
/** Asks for the phone. Resolves to Telegram's signed contact, '' when it went to the bot chat instead, null if refused. */
export const askPhone = () => new Promise<string | null>((done) => {
  if (__DEMO__) return done(''); // the preview must never collect a real phone
  if (!has('6.9')) return done(tg ? null : '');
  try { tg.requestContact((ok: boolean, r: any) => done(ok ? r?.response ?? '' : null)); } catch { done(null); }
});
export const askWrite = () => new Promise<boolean>((done) => {
  if (!has('6.9')) return done(false);
  try { tg.requestWriteAccess((ok: boolean) => done(ok)); } catch { done(false); }
});
