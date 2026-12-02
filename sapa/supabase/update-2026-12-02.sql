-- Sapa Forecast update, 2 December 2026: Snapchat as a source, and check-ins.
-- Run this once in Supabase (SQL Editor, New query, paste, Run) BEFORE pushing the new app. Safe to run twice.
-- It only widens two checks and refreshes the admin numbers: no data is touched.

alter table public.forecasts drop constraint if exists forecasts_via_check;
alter table public.forecasts add constraint forecasts_via_check check (via in ('wa', 'x', 'status', 'group', 'link', 'direct', 'other', 'snap'));

alter table public.visits drop constraint if exists visits_via_check;
alter table public.visits add constraint visits_via_check check (via in ('wa', 'x', 'status', 'group', 'link', 'direct', 'other', 'snap'));

alter table public.visits drop constraint if exists visits_kind_check;
alter table public.visits add constraint visits_kind_check check (kind in ('open', 'start', 'finish', 'share', 'ping', 'checkin'));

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
