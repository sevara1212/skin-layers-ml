// Connects the bot to the deployed app. Run after every change of APP_URL or WEBHOOK_SECRET: npm run setup-bot
import { readFileSync } from 'node:fs';

let file = '';
try { file = readFileSync(new URL('../.dev.vars', import.meta.url), 'utf8'); } catch { console.error('Create .dev.vars first (copy .dev.vars.example).'); process.exit(1); }
const env = Object.fromEntries(file.split('\n').filter((l) => /^\w+=/.test(l)).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim().replace(/^"(.*)"$/, '$1')]));
const { BOT_TOKEN, APP_URL, WEBHOOK_SECRET } = env;
if (!BOT_TOKEN || !/^[\w-]{8,256}$/.test(WEBHOOK_SECRET ?? '') || !/^https:\/\/[^/]+$/.test(APP_URL ?? '') || /YOUR-/.test(APP_URL)) {
  console.error('Check .dev.vars: BOT_TOKEN, APP_URL (https://…, no slash at the end), WEBHOOK_SECRET (letters, digits, - and _ only).'); process.exit(1);
}
const call = async (method, body = {}) => {
  const r = await (await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/${method}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })).json();
  if (!r.ok) { console.error(`${method}: ${r.description}`); process.exit(1); }
  return r.result;
};
const me = await call('getMe');
if (env.BOT_USERNAME && env.BOT_USERNAME !== me.username) console.warn(`! BOT_USERNAME is "${env.BOT_USERNAME}" but this token belongs to "${me.username}"`);
await call('setWebhook', { url: `${APP_URL}/tg/webhook`, secret_token: WEBHOOK_SECRET, allowed_updates: ['message', 'callback_query'] });
await call('setChatMenuButton', { menu_button: { type: 'web_app', text: 'Запись / Yozilish', web_app: { url: APP_URL + '/' } } });
await call('setMyCommands', { commands: [{ command: 'start', description: 'Записаться' }, { command: 'location', description: 'Адрес на карте' }] });
await call('setMyCommands', { language_code: 'uz', commands: [{ command: 'start', description: 'Yozilish' }, { command: 'location', description: 'Xaritadagi manzil' }] });
await call('setMyShortDescription', { language_code: 'uz', short_description: 'Manikyurga bir daqiqada yozilish. Qo‘ng‘iroqsiz va ro‘yxatdan o‘tmasdan.' });
await call('setMyShortDescription', { short_description: 'Запись на маникюр за минуту. Без звонков и регистрации.' });
console.log(`@${me.username} is connected to ${APP_URL}\nLink for clients: https://t.me/${me.username}?startapp`);
