-- Sapa Forecast: anonymous Lagos-wide stats.
-- Run once in Supabase: SQL Editor > New query > paste all of this > Run.
--
-- What it does:
--   * a table the public can ADD rows to but never read, change or delete
--   * one function that returns only aggregate numbers (totals, medians, percentages)
-- No names, phone numbers or device IDs are stored. The app never sends them.
--
-- Ran the first version of this file before? Run this line first. It only removes test rows:
--   drop table if exists public.forecasts cascade;

create table if not exists public.forecasts (
  id              bigint generated always as identity primary key,
  created_at      timestamptz not null default now(),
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
  shows           smallint not null default 0 check (shows between 0 and 45),
  events          text[] not null default '{}'
                  check (cardinality(events) <= 45 and array_to_string(events, ',') ~ '^([a-z0-9_]{1,24}(,[a-z0-9_]{1,24})*)?$'),
  club_nights     smallint not null default 0 check (club_nights between 0 and 60),
  mint_bundles    smallint not null default 0 check (mint_bundles between 0 and 1000),
  owambes         smallint not null default 0 check (owambes between 0 and 20),
  owambe_style    text check (owambe_style in ('mine', 'asoebi', 'glam')),
  beach_days      smallint not null default 0 check (beach_days between 0 and 20),
  ilashe_trips    smallint not null default 0 check (ilashe_trips between 0 and 6),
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
  friend          text check (friend in ('pay', 'split', 'forgot', 'leave'))
);

alter table public.forecasts enable row level security;

-- Anyone can add a forecast. There is deliberately no select, update or delete policy.
drop policy if exists "anyone can add a forecast" on public.forecasts;
create policy "anyone can add a forecast" on public.forecasts
  for insert to anon, authenticated
  with check (true);

grant insert on public.forecasts to anon, authenticated;

-- Aggregates only. security definer lets it count rows the public can't read.
-- my_crew is optional: with it, you also get the numbers for people in the same crew.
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
    'top_persona',        (select persona from public.forecasts group by persona order by count(*) desc, persona limit 1),
    'top_show',           (select e from public.forecasts, unnest(events) as e group by e order by count(*) desc, e limit 1),
    'crew_total',         count(*) filter (where crew = my_crew),
    'crew_median_damage', coalesce(percentile_cont(0.5) within group (order by damage_ngn) filter (where crew = my_crew), 0),
    'crew_percentile',    coalesce(round(100.0 * count(*) filter (where crew = my_crew and damage_ngn < my_damage)
                                         / nullif(count(*) filter (where crew = my_crew), 0)), 0)
  )
  from public.forecasts;
$$;

revoke all on function public.sapa_stats(bigint, text) from public;
grant execute on function public.sapa_stats(bigint, text) to anon, authenticated;


-- ---------------------------------------------------------------------------
-- Queries for your X thread. Run these yourself in the SQL editor (not public).
-- ---------------------------------------------------------------------------
-- How many forecasts so far:
--   select count(*) from forecasts;
-- Typical damage by crew (settings babes vs the guys paying for two):
--   select crew, count(*), round(percentile_cont(0.5) within group (order by damage_ngn)) as median_damage,
--          round(avg(days_broke), 1) as avg_days_broke
--   from forecasts group by crew order by median_damage desc;
-- IJGB vs locals:
--   select traveller, count(*), round(percentile_cont(0.5) within group (order by damage_ngn)) as median_damage
--   from forecasts group by traveller order by median_damage desc;
-- Most popular shows:
--   select e as show, count(*) from forecasts, unnest(events) e group by e order by 2 desc;
-- The most common sapa landfall dates:
--   select sapa_date, count(*) from forecasts where sapa_date is not null group by 1 order by 2 desc limit 5;
-- Share of people broke before Christmas:
--   select round(100.0 * count(*) filter (where sapa_date < '2026-12-25') / count(*)) from forecasts;
-- What the guys are buying their babes:
--   select partner_gift, count(*) from forecasts where partner_gift is not null group by 1 order by 2 desc;
-- The wallet question ("your guy forgot his wallet"):
--   select friend, count(*) from forecasts group by 1 order by 2 desc;
-- Aso-ebi or nah:
--   select owambe_style, count(*) from forecasts where owambe_style is not null group by 1 order by 2 desc;
-- Detty or Dirty, Lagos-wide:
--   select verdict, count(*), round(avg(detty_score)) from forecasts group by 1 order by 2 desc;
-- How much mint is being collected:
--   select count(*) filter (where mint_bundles > 0) as odogwus, sum(mint_bundles) as bundles from forecasts;
-- Ilashe vs Tarkwa people, and the boat cruise crowd:
--   select count(*) filter (where ilashe_trips > 0) as ilashe, count(*) filter (where boat_trips > 0) as boats from forecasts;
-- Chowdeck warriors by crew:
--   select crew, round(100.0 * count(*) filter (where food = 'chowdeck') / count(*)) as pct_chowdeck from forecasts group by 1;
-- December only vs till payday:
--   select horizon, count(*), round(percentile_cont(0.5) within group (order by damage_ngn)) from forecasts group by 1;
-- Personas:
--   select persona, count(*) from forecasts group by 1 order by 2 desc;
