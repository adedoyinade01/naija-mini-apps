-- Sapa Forecast backend: saved plans, usage counts, a live ticker and a private admin dashboard.
-- Run once in Supabase: SQL Editor > New query > paste all of this > Run.
-- Then add your email as the admin at the very bottom of this file (one line) and run that too.
--
-- What it sets up:
--   * forecasts: every finished plan. The public can ADD rows but never read, change or delete them.
--   * visits: opens, starts, finishes, shares and "still here" pings, for usage counts and "live now".
--   * sapa_admins: the email(s) allowed to read everything from /sapa/admin/.
--   * public functions that only return safe numbers: Lagos-wide stats and the live ticker.
--   * one admin-only function for the dashboard totals.
-- No names, phone numbers, emails, IP addresses or locations are stored. Each phone gets a random ID so
-- we can count unique people. An X handle is stored only when someone types one to be hailed on the ticker.
--
-- Ran an older version of this file? Run these first. They only remove test rows:
--   drop table if exists public.forecasts cascade;
--   drop table if exists public.visits cascade;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table if not exists public.forecasts (
  id              bigint generated always as identity primary key,
  created_at      timestamptz not null default now(),
  device_id       uuid not null,
  site            text check (site in ('github', 'pages', 'netlify', 'vercel', 'custom', 'local', 'other')),
  via             text check (via in ('wa', 'x', 'status', 'group', 'link', 'direct', 'other', 'snap')),
  handle          text check (handle ~ '^[A-Za-z0-9_]{1,15}$'),
  hidden          boolean not null default false,
  traveller       text not null check (traveller in ('local', 'ijgb', 'visitor', 'fake')),
  crew            text not null check (crew in ('solo', 'couple', 'sponsored', 'independent', 'settings', 'squad')),
  currency        text not null check (currency in ('NGN', 'USD', 'GBP', 'EUR', 'CAD')),
  wallet_ngn      bigint not null check (wallet_ngn between 0 and 100000000000),
  money_in_ngn    bigint not null check (money_in_ngn between 0 and 200000000000),
  damage_ngn      bigint not null check (damage_ngn between 0 and 100000000000),
  sapa_date       date check (sapa_date between date '2026-12-01' and date '2027-01-31'),
  days_broke      smallint not null default 0 check (days_broke between 0 and 62),
  persona         text not null check (persona ~ '^[a-z_]{1,40}$'),
  top_threat      text check (top_threat ~ '^[a-z_]{1,20}$'),
  horizon         text check (horizon in ('payday', 'december')),
  verdict         text check (verdict in ('detty', 'detty_dirty', 'dry', 'dirty')),
  detty_score     smallint check (detty_score between 0 and 100),
  talk            text check (char_length(talk) <= 200),
  shows           smallint not null default 0 check (shows between 0 and 45),
  events          text[] not null default '{}'
                  check (cardinality(events) <= 45 and array_to_string(events, ',') ~ '^([a-z0-9_]{1,24}(,[a-z0-9_]{1,24})*)?$'),
  club_nights     smallint not null default 0 check (club_nights between 0 and 600),
  club_title      text check (club_title in ('settings', 'baller', 'big_baller', 'odogwu')),
  club_spend_ngn  bigint not null default 0 check (club_spend_ngn between 0 and 100000000000),
  clubs           text[] not null default '{}'
                  check (cardinality(clubs) <= 20 and array_to_string(clubs, ',') ~ '^([a-z0-9_]{1,24}(,[a-z0-9_]{1,24})*)?$'),
  parades         smallint not null default 0 check (parades between 0 and 600),
  mint_bundles    integer not null default 0 check (mint_bundles between 0 and 50000),
  owambes         smallint not null default 0 check (owambes between 0 and 20),
  owambe_style    text check (owambe_style in ('mine', 'asoebi', 'glam')),
  beach_days      smallint not null default 0 check (beach_days between 0 and 120),
  ilashe_trips    smallint not null default 0 check (ilashe_trips between 0 and 40),
  boat_trips      smallint not null default 0 check (boat_trips between 0 and 4),
  jams            smallint not null default 0 check (jams between 0 and 10),
  shortlet_nights smallint not null default 0 check (shortlet_nights between 0 and 40),
  impromptu       real check (impromptu in (0, 1, 2.5, 5)),
  late_food       text check (late_food in ('always', 'sometimes', 'never')),
  bored_runs      smallint check (bored_runs in (0, 1, 2, 4)),
  fits            text check (fits in ('repeat', 'big', 'every')),
  glam            text check (glam in ('none', 'fresh', 'full')),
  stay            text check (stay in ('home', 'family', 'shortlet', 'hotel')),
  transport       text check (transport in ('bolt', 'car', 'danfo', 'driver')),
  food            text check (food in ('pot', 'pot_out', 'stock', 'cook_order', 'chowdeck', 'restaurants', 'gram')),
  family          text check (family in ('none', 'parents', 'siblings', 'village')),
  partner_gift    text check (partner_gift in ('vibes', 'perfume', 'staycation', 'iphone')),
  crossover       text check (crossover in ('service', 'party', 'beach', 'sleep')),
  friend          text check (friend in ('pay', 'split', 'forgot', 'leave')),
  plan            jsonb check (plan is null or (jsonb_typeof(plan) = 'object' and pg_column_size(plan) <= 16000))
);
create index if not exists forecasts_created_idx on public.forecasts (created_at desc);
create index if not exists forecasts_device_idx on public.forecasts (device_id, created_at);

create table if not exists public.visits (
  id          bigint generated always as identity primary key,
  created_at  timestamptz not null default now(),
  device_id   uuid not null,
  kind        text not null check (kind in ('open', 'start', 'finish', 'share', 'ping', 'checkin')),
  site        text check (site in ('github', 'pages', 'netlify', 'vercel', 'custom', 'local', 'other')),
  via         text check (via in ('wa', 'x', 'status', 'group', 'link', 'direct', 'other', 'snap'))
);
create index if not exists visits_created_idx on public.visits (created_at desc);
create index if not exists visits_device_idx on public.visits (device_id, created_at);

create table if not exists public.sapa_admins (
  email text primary key check (email = lower(email) and email ~ '^[^@\s]+@[^@\s]+$')
);

-- ---------------------------------------------------------------------------
-- Guard rails: the server sets the time, new plans are never hidden, and one phone can't flood the tables
-- ---------------------------------------------------------------------------
create or replace function public.sapa_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare n int;
begin
  new.created_at := now();
  if tg_table_name = 'forecasts' then
    new.hidden := false;
    select count(*) into n from public.forecasts where device_id = new.device_id and created_at > now() - interval '1 day';
    if n >= 30 then raise exception 'too many plans from this phone today' using errcode = 'P0001'; end if;
  else
    select count(*) into n from public.visits where device_id = new.device_id and created_at > now() - interval '1 day';
    if n >= 300 then raise exception 'too many visits from this phone today' using errcode = 'P0001'; end if;
  end if;
  return new;
end;
$$;

drop trigger if exists forecasts_guard on public.forecasts;
create trigger forecasts_guard before insert on public.forecasts for each row execute function public.sapa_guard();
drop trigger if exists visits_guard on public.visits;
create trigger visits_guard before insert on public.visits for each row execute function public.sapa_guard();

-- ---------------------------------------------------------------------------
-- Who is an admin: whoever is logged in with an email listed in sapa_admins
-- ---------------------------------------------------------------------------
create or replace function public.sapa_is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.sapa_admins where email = lower(coalesce(auth.jwt() ->> 'email', '')));
$$;
revoke all on function public.sapa_is_admin() from public;
grant execute on function public.sapa_is_admin() to authenticated;

-- ---------------------------------------------------------------------------
-- Row level security: the public can add, only admins can read, hide or delete
-- ---------------------------------------------------------------------------
alter table public.forecasts enable row level security;
alter table public.visits enable row level security;
alter table public.sapa_admins enable row level security;   -- no policies on purpose: nobody reads it through the API

drop policy if exists "anyone can add a forecast" on public.forecasts;
drop policy if exists "anyone can add a plan" on public.forecasts;
create policy "anyone can add a plan" on public.forecasts for insert to anon, authenticated with check (true);
drop policy if exists "admins read plans" on public.forecasts;
create policy "admins read plans" on public.forecasts for select to authenticated using (public.sapa_is_admin());
drop policy if exists "admins hide plans" on public.forecasts;
create policy "admins hide plans" on public.forecasts for update to authenticated using (public.sapa_is_admin()) with check (public.sapa_is_admin());
drop policy if exists "admins delete plans" on public.forecasts;
create policy "admins delete plans" on public.forecasts for delete to authenticated using (public.sapa_is_admin());

drop policy if exists "anyone can log a visit" on public.visits;
create policy "anyone can log a visit" on public.visits for insert to anon, authenticated with check (true);
drop policy if exists "admins read visits" on public.visits;
create policy "admins read visits" on public.visits for select to authenticated using (public.sapa_is_admin());

revoke all on public.forecasts, public.visits, public.sapa_admins from anon, authenticated;
grant insert on public.forecasts, public.visits to anon, authenticated;
grant select, delete on public.forecasts to authenticated;
grant update (hidden) on public.forecasts to authenticated;   -- admins can only flip "hidden", nothing else
grant select on public.visits to authenticated;

-- ---------------------------------------------------------------------------
-- Public: Lagos-wide numbers for "You vs Lagos" (aggregates only)
-- ---------------------------------------------------------------------------
drop function if exists public.sapa_stats(bigint);
create or replace function public.sapa_stats(my_damage bigint, my_crew text default null)
returns json
language sql
stable
security definer
set search_path = public
as $$
  select json_build_object(
    'total',              count(*),
    'median_damage',      coalesce(percentile_cont(0.5) within group (order by damage_ngn), 0),
    'pct_before_xmas',    coalesce(round(100.0 * count(*) filter (where sapa_date < date '2026-12-25') / nullif(count(*), 0)), 0),
    'pct_survive',        coalesce(round(100.0 * count(*) filter (where sapa_date is null) / nullif(count(*), 0)), 0),
    'percentile',         coalesce(round(100.0 * count(*) filter (where damage_ngn < my_damage) / nullif(count(*), 0)), 0),
    'top_persona',        (select persona from public.forecasts where not hidden group by persona order by count(*) desc, persona limit 1),
    'top_show',           (select e from public.forecasts, unnest(events) as e where not hidden group by e order by count(*) desc, e limit 1),
    'crew_total',         count(*) filter (where crew = my_crew),
    'crew_median_damage', coalesce(percentile_cont(0.5) within group (order by damage_ngn) filter (where crew = my_crew), 0),
    'crew_percentile',    coalesce(round(100.0 * count(*) filter (where crew = my_crew and damage_ngn < my_damage)
                                         / nullif(count(*) filter (where crew = my_crew), 0)), 0)
  )
  from public.forecasts
  where not hidden;
$$;
revoke all on function public.sapa_stats(bigint, text) from public;
grant execute on function public.sapa_stats(bigint, text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Public: the live ticker. Amounts rounded to the nearest ₦10k, no IDs, no answers,
-- handles only for people who typed one. Hidden plans never show.
-- ---------------------------------------------------------------------------
create or replace function public.sapa_ticker()
returns json
language sql
stable
security definer
set search_path = public
as $$
  select json_build_object(
    'recent', coalesce((
      select json_agg(t) from (
        select date_trunc('minute', created_at) as at, crew, round(wallet_ngn::numeric, -4) as wallet_ngn, round(damage_ngn::numeric, -4) as damage_ngn,
               sapa_date, verdict, club_title, shows, mint_bundles, handle
        from public.forecasts
        where not hidden and created_at > now() - interval '3 days'
        order by created_at desc
        limit 12
      ) t), '[]'::json),
    'top_today', (
      select row_to_json(t) from (
        select crew, round(wallet_ngn::numeric, -4) as wallet_ngn, round(damage_ngn::numeric, -4) as damage_ngn,
               sapa_date, verdict, club_title, shows, mint_bundles, handle
        from public.forecasts
        where not hidden and created_at >= (date_trunc('day', now() at time zone 'Africa/Lagos') at time zone 'Africa/Lagos')
        order by damage_ngn desc, created_at desc
        limit 1
      ) t),
    'total', (select count(*) from public.forecasts where not hidden)
  );
$$;
revoke all on function public.sapa_ticker() from public;
grant execute on function public.sapa_ticker() to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Admin only: everything the dashboard's top half needs, in one call
-- ---------------------------------------------------------------------------
create or replace function public.sapa_admin_overview(n_days int default 30)
returns json
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  today timestamptz := date_trunc('day', now() at time zone 'Africa/Lagos') at time zone 'Africa/Lagos';
begin
  if not public.sapa_is_admin() then
    raise exception 'not an admin' using errcode = '42501';
  end if;
  return json_build_object(
    'plans',          (select count(*) from public.forecasts),
    'people',         (select count(distinct device_id) from public.forecasts),
    'visitors',       (select count(distinct device_id) from public.visits),
    'plans_today',    (select count(*) from public.forecasts where created_at >= today),
    'people_today',   (select count(distinct device_id) from public.forecasts where created_at >= today),
    'visitors_today', (select count(distinct device_id) from public.visits where created_at >= today),
    'live_now',       (select count(distinct device_id) from public.visits where created_at > now() - interval '5 minutes'),
    'handles',        (select count(*) from public.forecasts where handle is not null),
    'hidden',         (select count(*) from public.forecasts where hidden),
    'funnel', (select json_build_object(
                 'opened',   count(distinct device_id) filter (where kind = 'open'),
                 'started',  count(distinct device_id) filter (where kind = 'start'),
                 'finished', count(distinct device_id) filter (where kind = 'finish'),
                 'shared',   count(distinct device_id) filter (where kind = 'share'),
                 'checkedin', count(distinct device_id) filter (where kind = 'checkin'))
               from public.visits),
    'by_day', (select coalesce(json_agg(d order by d.day), '[]'::json) from (
                 select (created_at at time zone 'Africa/Lagos')::date as day, count(*) as plans, count(distinct device_id) as people
                 from public.forecasts where created_at > now() - make_interval(days => greatest(1, least(n_days, 120)))
                 group by 1) d),
    'titles',   (select coalesce(json_object_agg(k, n), '{}'::json) from (select coalesce(club_title, 'no_clubs') k, count(*) n from public.forecasts group by 1) t),
    'verdicts', (select coalesce(json_object_agg(k, n), '{}'::json) from (select coalesce(verdict, 'none') k, count(*) n from public.forecasts group by 1) t),
    'crews',    (select coalesce(json_object_agg(k, n), '{}'::json) from (select crew k, count(*) n from public.forecasts group by 1) t),
    'sites',    (select coalesce(json_object_agg(k, n), '{}'::json) from (select coalesce(site, 'other') k, count(distinct device_id) n from public.visits group by 1) t),
    'vias',     (select coalesce(json_object_agg(k, n), '{}'::json) from (select coalesce(via, 'other') k, count(distinct device_id) n from public.visits where kind = 'open' group by 1) t),
    'top_shows', (select coalesce(json_agg(t), '[]'::json) from (select e as id, count(*) as n from public.forecasts, unnest(events) e group by e order by 2 desc, 1 limit 8) t),
    'top_clubs', (select coalesce(json_agg(t), '[]'::json) from (select e as id, count(*) as n from public.forecasts, unnest(clubs) e group by e order by 2 desc, 1 limit 8) t),
    'median_wallet', (select coalesce(percentile_cont(0.5) within group (order by wallet_ngn), 0) from public.forecasts),
    'median_damage', (select coalesce(percentile_cont(0.5) within group (order by damage_ngn), 0) from public.forecasts),
    'pct_before_xmas', (select coalesce(round(100.0 * count(*) filter (where sapa_date < date '2026-12-25') / nullif(count(*), 0)), 0) from public.forecasts),
    'mint_bundles', (select coalesce(sum(mint_bundles), 0) from public.forecasts)
  );
end;
$$;
revoke all on function public.sapa_admin_overview(int) from public;
grant execute on function public.sapa_admin_overview(int) to authenticated;


-- ---------------------------------------------------------------------------
-- LAST STEP: make yourself the admin. Put your email in, then run just this line.
-- Use the same email you give the admin user in Authentication > Users.
-- ---------------------------------------------------------------------------
-- insert into public.sapa_admins (email) values (lower('you@example.com')) on conflict do nothing;


-- ---------------------------------------------------------------------------
-- Queries for your X threads. Run these yourself in the SQL editor (not public).
-- ---------------------------------------------------------------------------
-- How many plans and people so far:
--   select count(*) as plans, count(distinct device_id) as people from forecasts;
-- Baller, Big Baller or Odogwu:
--   select club_title, count(*), round(percentile_cont(0.5) within group (order by club_spend_ngn)) as median_club_spend
--   from forecasts where club_title is not null group by 1 order by 2 desc;
-- Most picked clubs:
--   select c as club, count(*) from forecasts, unnest(clubs) c group by c order by 2 desc;
-- Typical damage by crew:
--   select crew, count(*), round(percentile_cont(0.5) within group (order by damage_ngn)) as median_damage from forecasts group by crew order by 3 desc;
-- Most popular shows:
--   select e as show, count(*) from forecasts, unnest(events) e group by e order by 2 desc;
-- The most common sapa landfall dates:
--   select sapa_date, count(*) from forecasts where sapa_date is not null group by 1 order by 2 desc limit 5;
-- Share of people broke before Christmas:
--   select round(100.0 * count(*) filter (where sapa_date < '2026-12-25') / count(*)) from forecasts;
-- Detty or Dirty, Lagos-wide:
--   select verdict, count(*), round(avg(detty_score)) from forecasts group by 1 order by 2 desc;
-- How much mint is being collected:
--   select count(*) filter (where mint_bundles > 0) as odogwus, sum(mint_bundles) as bundles, sum(parades) as parades from forecasts;
-- Where people came from (WhatsApp, X, links) and which address worked for them:
--   select via, site, count(distinct device_id) from visits where kind = 'open' group by 1, 2 order by 3 desc;
