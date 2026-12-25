-- Nail booking: full schema. Paste into Supabase -> SQL Editor -> Run (once, on an empty project).
-- All times are timestamptz (UTC). Money is whole so'm.

create extension if not exists btree_gist;

create table masters (
  id               bigint primary key,
  name             text not null,
  name_uz          text not null default '',        -- Latin spelling for Uzbek
  name_gen         text not null default '',        -- Russian genitive, for "у Диёры"
  lang             text not null default 'ru' check (lang in ('ru','uz')),  -- language the bot uses with her
  bio              text not null default '',
  address          text not null default '',
  map_url          text not null default '',
  lat              double precision,                -- map pin she sends to the bot; clients get it after booking
  lng              double precision,
  route_video      text,                            -- 'video:<file_id>' or 'video_note:<file_id>': how to get there
  instagram        text not null default '',
  rating           numeric(2,1) check (rating between 1 and 5),
  reviews_count    int check (reviews_count >= 0),
  tz_offset_min    int not null default 300,        -- Tashkent, UTC+5, no DST
  buffer_min       int not null default 15 check (buffer_min between 0 and 240),
  slot_step_min    int not null default 30 check (slot_step_min between 5 and 240),
  min_notice_min   int not null default 60 check (min_notice_min >= 0),
  cancel_cutoff_min int not null default 180 check (cancel_cutoff_min >= 0),
  deposit_enabled  boolean not null default false,
  deposit_amount   int not null default 50000 check (deposit_amount >= 1000),
  last_digest_date date
);

-- Gallery at the top of her page. She adds photos by sending them to the bot.
create table photos (
  id         bigint generated always as identity primary key,
  master_id  bigint not null references masters(id),
  file_id    text not null,                         -- Telegram file_id
  sort       timestamptz not null default now()     -- earliest first = cover
);

create table services (
  id           bigint generated always as identity primary key,
  master_id    bigint not null references masters(id),
  name         text not null check (name <> ''),
  name_uz      text not null default '',
  category     text not null default '',
  category_uz  text not null default '',
  duration_min int not null check (duration_min between 5 and 720),
  price        int not null check (price >= 0),
  active       boolean not null default true,       -- false = hidden from clients
  deleted      boolean not null default false,
  sort         int not null default 0
);

create table working_hours (
  master_id bigint not null references masters(id),
  weekday   int not null check (weekday between 0 and 6),  -- 0 = Monday
  is_off    boolean not null default false,
  start_min int not null check (start_min between 0 and 1440),
  end_min   int not null check (end_min between 0 and 1440),
  primary key (master_id, weekday),
  check (is_off or start_min < end_min)
);

-- Hours for one particular day. A row here replaces the usual week for that date; [] = day off.
create table day_hours (
  master_id bigint not null references masters(id),
  day       date not null,
  spans     jsonb not null default '[]',            -- [[600,840],[960,1200]] = 10:00-14:00 and 16:00-20:00
  lunch     jsonb,                                  -- [780,840] = obed 13:00-14:00, null = none
  primary key (master_id, day)
);

create table blocks (
  id        bigint generated always as identity primary key,
  master_id bigint not null references masters(id),
  starts_at timestamptz not null,
  ends_at   timestamptz not null,
  note      text not null default '',
  check (ends_at > starts_at)
);
create index on blocks (master_id, starts_at);

create table clients (
  id          bigint generated always as identity primary key,
  master_id   bigint not null references masters(id),
  tg_id       bigint not null,
  name        text not null default '',
  username    text,
  phone       text,
  lang        text not null default 'ru' check (lang in ('ru','uz')),
  notes       text not null default '',
  can_message boolean not null default true,        -- false after Telegram says the bot is blocked
  created_at  timestamptz not null default now(),
  unique (master_id, tg_id)
);

create table bookings (
  id                  uuid primary key default gen_random_uuid(),
  master_id           bigint not null references masters(id),
  client_id           bigint not null references clients(id),
  items               jsonb not null,               -- [{id,name,name_uz,price,duration_min}] as sold
  price               int not null,
  starts_at           timestamptz not null,
  ends_at             timestamptz not null,
  busy_until          timestamptz not null,         -- ends_at + buffer
  status              text not null default 'held'
                      check (status in ('held','confirmed','completed','cancelled','no_show')),
  hold_expires_at     timestamptz,
  scheduled_at        timestamptz not null default now(),  -- when the current time was chosen
  master_confirmed_at timestamptz,
  client_confirmed_at timestamptz,
  reschedule_offered_at timestamptz,
  cancelled_by        text check (cancelled_by in ('client','master','system')),
  cancelled_at        timestamptz,
  deposit_amount      int not null default 0,
  deposit_status      text not null default 'none'
                      check (deposit_status in ('none','pending','paid','awaiting_choice','refund_due','refunded','kept')),
  payment_id          bigint,
  reminded_24h_at     timestamptz,
  reminded_1h_at      timestamptz,
  thanked_at          timestamptz,
  created_at          timestamptz not null default now(),
  check (ends_at > starts_at and busy_until >= ends_at),
  -- The guarantee behind "no double booking": two live bookings can never overlap,
  -- whatever the application code does and however many requests race.
  constraint no_double_booking exclude using gist (
    master_id with =, tstzrange(starts_at, busy_until) with &&
  ) where (status in ('held','confirmed'))
);
create index on bookings (master_id, starts_at);
create index on bookings (client_id, starts_at);

create table payments (
  id             bigint generated always as identity primary key,
  booking_id     uuid not null references bookings(id),
  provider       text not null check (provider in ('payme','click')),
  provider_tx_id text not null,
  provider_ref   text,                              -- Click payment_id, needed for refunds
  provider_time  bigint,
  amount         int not null,                      -- so'm
  state          int not null default 1,            -- 1 created, 2 performed, -1 / -2 cancelled
  reason         int,
  created_at     timestamptz not null default now(),
  performed_at   timestamptz,
  cancelled_at   timestamptz,
  unique (provider, provider_tx_id)
);
create index on payments (booking_id);
-- One live payment attempt per booking, so a deposit can't be paid twice.
create unique index one_live_payment on payments (booking_id) where state in (1, 2);

-- ---------------------------------------------------------------- guards

-- Bookings vs blocked time. Both sides take the same lock, so a client and the
-- master acting in the same instant cannot both win.
create function guard_booking() returns trigger language plpgsql as $$
begin
  if new.status not in ('held','confirmed') then return new; end if;
  if tg_op = 'UPDATE' and new.starts_at = old.starts_at and new.busy_until = old.busy_until
     and old.status in ('held','confirmed') then return new; end if;
  perform pg_advisory_xact_lock(new.master_id);
  if exists (select 1 from blocks b where b.master_id = new.master_id
             and b.starts_at < new.busy_until and b.ends_at > new.starts_at) then
    raise exception 'slot_blocked' using errcode = '23P01';
  end if;
  return new;
end $$;
create trigger guard_booking before insert or update on bookings
  for each row execute function guard_booking();

create function lock_master() returns trigger language plpgsql as $$
begin perform pg_advisory_xact_lock(new.master_id); return new; end $$;
create trigger lock_master before insert or update on blocks
  for each row execute function lock_master();

-- ---------------------------------------------------------------- functions

create function sweep_holds() returns void language sql as $$
  update bookings set status = 'cancelled', cancelled_by = 'system', cancelled_at = now(),
         deposit_status = 'none'
  where status = 'held' and hold_expires_at < now();
$$;

-- Marks the deposit paid and the booking confirmed in one transaction.
-- 'ok' | 'already' | 'gone' (hold ran out and the slot was released: the payment must be refused)
create function perform_payment(p_payment bigint) returns text language plpgsql as $$
declare p payments; b bookings;
begin
  select * into p from payments where id = p_payment for update;
  if p.state = 2 then return 'already'; end if;
  if p.state <> 1 then return 'gone'; end if;
  select * into b from bookings where id = p.booking_id for update;
  if b.status <> 'held' then return 'gone'; end if;
  update bookings set status = 'confirmed', deposit_status = 'paid', payment_id = p.id,
         hold_expires_at = null, scheduled_at = now() where id = b.id;
  update payments set state = 2, performed_at = now() where id = p.id;
  return 'ok';
end $$;

-- Each claim_* marks rows and returns them, so a message is never sent twice.
create function claim_24h() returns setof bookings language sql as $$
  update bookings set reminded_24h_at = now()
  where status = 'confirmed' and reminded_24h_at is null
    and starts_at <= now() + interval '24 hours' and starts_at > now() + interval '3 hours'
    and scheduled_at < starts_at - interval '24 hours'   -- booked later than that: just confirmed anyway
  returning *;
$$;
create function claim_1h() returns setof bookings language sql as $$
  update bookings set reminded_1h_at = now()
  where status = 'confirmed' and reminded_1h_at is null
    and starts_at <= now() + interval '1 hour' and starts_at > now() + interval '10 minutes'
    and scheduled_at < starts_at - interval '90 minutes'
  returning *;
$$;
-- The master forgot to close a visit: 3 hours after it ended it counts as completed.
create function claim_finished() returns setof bookings language sql as $$
  update bookings set status = 'completed'
  where status = 'confirmed' and ends_at < now() - interval '3 hours'
  returning *;
$$;
create function claim_thanks(p_id uuid) returns setof bookings language sql as $$
  update bookings set thanked_at = now()
  where id = p_id and status = 'completed' and thanked_at is null returning *;
$$;
-- The master cancelled and the client never answered: refund anyway after 24 hours.
create function claim_silent_refunds() returns setof bookings language sql as $$
  update bookings set deposit_status = 'refund_due'
  where status = 'cancelled' and deposit_status = 'awaiting_choice'
    and cancelled_at < now() - interval '24 hours'
  returning *;
$$;
-- True once per day, from 09:00 to noon master time.
create function claim_digest() returns setof masters language sql as $$
  update masters set last_digest_date = (now() at time zone 'utc' + tz_offset_min * interval '1 minute')::date
  where (now() at time zone 'utc' + tz_offset_min * interval '1 minute')::time between '09:00' and '12:00'
    and last_digest_date is distinct from (now() at time zone 'utc' + tz_offset_min * interval '1 minute')::date
  returning *;
$$;

create function client_list(p_master bigint)
returns table (id bigint, name text, username text, phone text, notes text, can_message boolean,
               visits bigint, no_shows bigint, last_visit timestamptz)
language sql stable as $$
  select c.id, c.name, c.username, c.phone, c.notes, c.can_message,
         count(*) filter (where b.status = 'completed'),
         count(*) filter (where b.status = 'no_show'),
         max(b.starts_at) filter (where b.status = 'completed')
  from clients c join bookings b on b.client_id = c.id and b.cancelled_by is distinct from 'system' and b.status <> 'held'
  where c.master_id = p_master
  group by c.id
  order by max(b.starts_at) desc;
$$;

-- ---------------------------------------------------------------- access
-- Only the Worker (service_role) may touch anything. The public anon key gets nothing.
do $$ declare t text; begin
  foreach t in array array['masters','photos','services','working_hours','day_hours','blocks','clients','bookings','payments'] loop
    execute format('alter table %I enable row level security', t);
    execute format('revoke all on %I from public, anon, authenticated', t);
    execute format('grant select, insert, update, delete on %I to service_role', t);
  end loop;
end $$;
grant usage on schema public to service_role;
grant usage on all sequences in schema public to service_role;
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on all functions in schema public to service_role;
