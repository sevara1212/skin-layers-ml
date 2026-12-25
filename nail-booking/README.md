# Nail booking: Telegram Mini App + bot

Booking for one nail master. Clients open a link, pick services and a time, share their phone. She runs everything from the same app; only her Telegram ID sees her side.

- `src/`: the mini app (Preact). `src/client` is what clients see, `src/master` is her side
- `worker/`: one Cloudflare Worker with the API, bot, payments and the once-a-minute reminders
- `db/`: `schema.sql` and `seed.sql` for Supabase
- `MASTER_GUIDE.ru.md`, `MASTER_GUIDE.uz.md`: a one-page guide to give her

## Set up (about 30 minutes, everything on free plans)

You need Node 22+, a Telegram account, and free accounts at [Supabase](https://supabase.com) and [Cloudflare](https://dash.cloudflare.com).

**1. Bot.** In Telegram open @BotFather, send `/newbot`, keep the token.

**2. Database.** Create a Supabase project. In **SQL Editor** run all of `db/schema.sql`, then `db/seed.sql`. From the project's API settings copy the project URL and a **secret** key (`sb_secret_…`, or the older `service_role` key). Never use the publishable/anon key; it has no access here.

**3. Settings.** Fill in `vars` in `wrangler.jsonc`. Copy `.dev.vars.example` to `.dev.vars` and fill that in too. `MASTER_TG_ID` can stay `0` for now. Pick a long random `WEBHOOK_SECRET` (letters and digits).

**4. Deploy.**

```bash
npm install
```
```bash
npx wrangler login
```
```bash
npm run deploy
```

The first deploy prints your address, `https://nail-booking.<you>.workers.dev`. Put it in `APP_URL` in both files. Then store the secrets (each command asks for the value):

```bash
npx wrangler secret put BOT_TOKEN
```
```bash
npx wrangler secret put SUPABASE_KEY
```
```bash
npx wrangler secret put WEBHOOK_SECRET
```

**5. Connect the bot.**

```bash
npm run setup-bot
```

**6. Make her the master.** She sends `/id` to the bot, which answers with her number. Put it in `MASTER_TG_ID` in `wrangler.jsonc` and run `npm run deploy` again. She must press Start in the bot, otherwise it can't message her.

**7. Make the link open the app directly.** In @BotFather: `/mybots` → the bot → **Bot Settings** → **Configure Mini App** → enable, and paste `APP_URL`. The link for her Instagram bio is then `https://t.me/<bot>?startapp`.

**8. Check it.** Book from a second Telegram account. She should get "Новая запись", the client "Вы записаны".

## Changing prices, hours and the rest

She does this in the app, no code: **Настройки** → Услуги и цены / Часы работы / Правила записи / Депозит / Профиль. Clients see changes at once; existing bookings keep the price they were made at. Her photos appear when she sends them to the bot; she picks the cover or deletes them in **Настройки → Фото**. Until then the page shows five stock photos from `public/photos` (credits there). Replace them before launch, so clients don't take them for her work.

Before launch she should send the bot her location (paperclip → Location), and a short video of the way to her door, so clients get both after booking, fill in **Профиль** (address, Instagram, rating) and set a price for **Снятие**, which is hidden until it has one.

## Deposits (optional)

The switch in **Настройки → Депозит** works once at least one provider is connected. Both need her own merchant contract.

| | In `wrangler.jsonc` | Secret | Endpoint to give the provider |
|---|---|---|---|
| Payme | `PAYME_MERCHANT_ID` | `PAYME_KEY` | `APP_URL/pay/payme`, account field `booking_id` |
| Click | `CLICK_SERVICE_ID`, `CLICK_MERCHANT_ID`, `CLICK_MERCHANT_USER_ID` | `CLICK_SECRET_KEY` | `APP_URL/pay/click` for both Prepare and Complete |

**Run each provider's own test/sandbox checks before turning deposits on.** This code was tested against simulated Payme and Click requests, not the live services. Ask the provider whether her contract needs fiscal receipt details; they are not sent.

Refunds: Click deposits are returned automatically. Payme refunds are made in the Payme cabinet; the bot sends her a task with the amount and client, and closes it when Payme reports the refund or she presses the button.

## How the rules work

- **No double booking** is enforced by the database (`no_double_booking` in `schema.sql`), not just by hiding times.
- Tapping a time holds it for 10 minutes. Going to payment gives a fresh 10. A payment that arrives after the time was released is refused.
- She sets hours for each date in **Записи → Изменить**: any open and closed times, plus obed. Dates she hasn't touched follow **Настройки → Обычная неделя**.
- After booking the client gets the details with a Yandex Maps link, a map pin and her video of the way. Reminders go out 24 hours and 1 hour before. Someone who books less than 24 hours ahead gets only the 1-hour one.
- Bookings are confirmed instantly. Her "Подтвердить" marks that she has seen it.
- Blocking time or changing hours never cancels anything. Affected bookings are flagged at the top of her day.
- Client cancels before the cutoff (3 hours by default): full refund. Later, or no-show: deposit kept. She cancels: the client moves it or gets it back; no answer in 24 hours means refund.
- A visit she forgets to close becomes "completed" 3 hours after it ends. She can still change it to a no-show.
- Clients book 14 days ahead. Returning clients can go 45 days ahead, so "again in 3 weeks" works.

## Languages

Russian and Uzbek (Latin), in the app and the bot. A new client gets Uzbek if their Telegram is in Uzbek, otherwise Russian; anyone can switch with **Рус / O‘zb** in the app or the button under the bot's `/start` message, and the choice is remembered. The master's own language is separate. Service names have a Russian and an Uzbek field in **Услуги и цены**; an empty Uzbek name falls back to the Russian one.

Texts live in `src/i18n/ru.ts`, `src/i18n/uz.ts` and `worker/texts.ts`.

## The HTML files

- `preview.html`: the whole app in one file with sample data, shown on two connected phones (client and Diyora, with the bot messages each gets). On a real phone it fills the screen instead. Double-click it, send it to someone, or host it on any https address and set that as a Mini App to see it inside Telegram. It saves nothing and sends no messages. Rebuild with `npm run build:demo`.
- `dist/index.html` (made by `npm run build`): the real app, also one file. It needs the Worker behind it, so publish it with `npm run deploy`.

## Development

```bash
npm run demo
```
Clickable preview in a browser with sample data and no setup.

```bash
npm test
```
Runs the real Worker against real Postgres with a fake Telegram and Click. Needs PostgreSQL 16 and [PostgREST](https://github.com/PostgREST/postgrest/releases); set `PGBIN` and `POSTGREST` to their paths. `node test/run.mjs --serve` keeps that stack running and prints client and master links.
