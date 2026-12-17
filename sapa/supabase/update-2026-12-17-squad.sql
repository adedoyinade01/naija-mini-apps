-- Detty Forecast: Who's going and Find your squad (17 Dec 2026)
-- Run once in Supabase: SQL Editor > New query > paste all of this > Run. It's safe to run again.
-- Run it BEFORE you push the new app. Until it's run, the app simply doesn't show these features.
--
-- What it adds:
--   * going: people who chose to show their X handle and/or Snapchat username for a show they're going to.
--       - Only people who also joined that show can see them, and only until the show ends.
--       - After the show the row stays as a private record that only admins can see (the admin page has a CSV download).
--       - "Remove me" in the app deletes the row for good.
--       - squad = true means "I don't want to go alone": they also appear in Find your squad.
--   * going_reports: one row per report (one report per phone per entry). A report hides the entry until an admin checks it.
--   * going_blocked: handles an admin blocked. They're hidden everywhere and can't be added again.
--   * public functions: counts per show, join, the lists, remove, report. They never return phone IDs.
--   * admin functions: everything the admin "Who's going" section needs.
-- Handles are typed by people and not verified. The app says so.

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table if not exists public.going (
  id            bigint generated always as identity primary key,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  device_id     uuid not null,
  event_id      text not null check (event_id ~ '^[a-z0-9_]{1,24}$'),
  event_date    date not null check (event_date between date '2026-12-01' and date '2027-01-31'),   -- the show's last date
  x_handle      text check (x_handle ~ '^[A-Za-z0-9_]{1,15}$'),
  snap          text check (snap ~ '^[a-z][a-z0-9._-]{1,13}[a-z0-9]$'),                                -- stored lowercase
  squad         boolean not null default false,
  hidden        boolean not null default false,
  report_count  smallint not null default 0,
  reported_at   timestamptz,
  constraint going_has_a_handle check (x_handle is not null or snap is not null),
  constraint going_one_per_phone unique (device_id, event_id)
);
create index if not exists going_event_idx on public.going (event_id, event_date);
create index if not exists going_device_idx on public.going (device_id);

create table if not exists public.going_reports (
  going_id    bigint not null references public.going (id) on delete cascade,
  device_id   uuid not null,
  created_at  timestamptz not null default now(),
  primary key (going_id, device_id)
);
create index if not exists going_reports_device_idx on public.going_reports (device_id, created_at);

create table if not exists public.going_blocked (
  platform    text not null check (platform in ('x', 'snap')),
  handle      text not null check (handle = lower(handle) and handle ~ '^[a-z0-9._-]{1,15}$'),
  created_at  timestamptz not null default now(),
  primary key (platform, handle)
);

-- Nobody reads or writes these tables directly: everything goes through the functions below.
alter table public.going enable row level security;
alter table public.going_reports enable row level security;
alter table public.going_blocked enable row level security;
revoke all on public.going, public.going_reports, public.going_blocked from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function public.sapa_lagos_today()
returns date
language sql
stable
as $$ select (now() at time zone 'Africa/Lagos')::date; $$;

-- "@Tunde_X " -> "Tunde_X"; empty -> null
create or replace function public.sapa_clean_handle(h text)
returns text
language sql
immutable
as $$ select nullif(btrim(regexp_replace(coalesce(h, ''), '^\s*@+', '')), ''); $$;

-- ---------------------------------------------------------------------------
-- Public: counts for every show. Planning = phones whose saved plan has the show; sharing and squad = joined, not hidden, show not over.
-- ---------------------------------------------------------------------------
create or replace function public.sapa_going_counts()
returns json
language sql
stable
security definer
set search_path = public
as $$
  with planning as (
    select e as event_id, count(distinct device_id) as n
    from public.forecasts, unnest(events) as e
    where not hidden
    group by e
  ), sharing as (
    select event_id, count(*) as n, count(*) filter (where squad) as squad
    from public.going
    where not hidden and event_date >= public.sapa_lagos_today()
    group by event_id
  )
  select coalesce(json_object_agg(t.k, t.v), '{}'::json)
  from (
    select coalesce(p.event_id, s.event_id) as k,
           json_build_object('planning', greatest(coalesce(p.n, 0), coalesce(s.n, 0)), 'sharing', coalesce(s.n, 0), 'squad', coalesce(s.squad, 0)) as v
    from planning p full join sharing s on s.event_id = p.event_id
  ) t;
$$;
revoke all on function public.sapa_going_counts() from public;
grant execute on function public.sapa_going_counts() to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Public: your own entry for a show (null if you haven't joined)
-- ---------------------------------------------------------------------------
create or replace function public.sapa_going_me(p_device uuid, p_event text)
returns json
language sql
stable
security definer
set search_path = public
as $$
  select json_build_object('x', x_handle, 'snap', snap, 'squad', squad, 'hidden', hidden,
                           'over', event_date < public.sapa_lagos_today())
  from public.going
  where device_id = p_device and event_id = p_event;
$$;
revoke all on function public.sapa_going_me(uuid, text) from public;
grant execute on function public.sapa_going_me(uuid, text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Public: join a show, or change your entry (handles, squad)
-- ---------------------------------------------------------------------------
create or replace function public.sapa_going_join(p_device uuid, p_event text, p_event_date date,
                                                  p_x text default null, p_snap text default null, p_squad boolean default false)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  x  text := public.sapa_clean_handle(p_x);
  sn text := lower(public.sapa_clean_handle(p_snap));
  n  int;
begin
  if p_device is null then raise exception 'This phone has no ID yet. Refresh and try again.' using errcode = '22023'; end if;
  if p_event is null or p_event !~ '^[a-z0-9_]{1,24}$' then raise exception 'We don''t know that show.' using errcode = '22023'; end if;
  if p_event_date is null or p_event_date > date '2027-01-31' then raise exception 'We don''t know that show''s date.' using errcode = '22023'; end if;
  if p_event_date < public.sapa_lagos_today() then raise exception 'This show is over.' using errcode = '22023'; end if;
  if x is null and sn is null then raise exception 'Add your X handle or your Snapchat username.' using errcode = '22023'; end if;
  if x is not null and x !~ '^[A-Za-z0-9_]{1,15}$' then
    raise exception 'That X handle doesn''t look right: letters, numbers and _ only, up to 15.' using errcode = '22023';
  end if;
  if sn is not null and sn !~ '^[a-z][a-z0-9._-]{1,13}[a-z0-9]$' then
    raise exception 'That Snapchat username doesn''t look right: 3 to 15 letters, numbers, - _ or ., starting with a letter.' using errcode = '22023';
  end if;
  if exists (select 1 from public.going_blocked b
             where (b.platform = 'x' and b.handle = lower(x)) or (b.platform = 'snap' and b.handle = sn)) then
    raise exception 'That handle can''t be added here.' using errcode = 'P0001';
  end if;

  -- One phone: at most two different X handles and two Snapchat usernames, 60 shows, 80 changes a day
  if x is not null then
    select count(distinct lower(x_handle)) into n from public.going
    where device_id = p_device and x_handle is not null and lower(x_handle) <> lower(x);
    if n >= 2 then raise exception 'This phone has already used two other X handles.' using errcode = 'P0001'; end if;
  end if;
  if sn is not null then
    select count(distinct snap) into n from public.going
    where device_id = p_device and snap is not null and snap <> sn;
    if n >= 2 then raise exception 'This phone has already used two other Snapchat usernames.' using errcode = 'P0001'; end if;
  end if;
  select count(*) into n from public.going where device_id = p_device and updated_at > now() - interval '1 day';
  if n >= 80 then raise exception 'Too many changes from this phone today. Try again tomorrow.' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.going where device_id = p_device and event_id = p_event) then
    select count(*) into n from public.going where device_id = p_device;
    if n >= 60 then raise exception 'This phone has joined too many shows.' using errcode = 'P0001'; end if;
  end if;

  insert into public.going (device_id, event_id, event_date, x_handle, snap, squad)
  values (p_device, p_event, p_event_date, x, sn, coalesce(p_squad, false))
  on conflict (device_id, event_id) do update
    set x_handle = excluded.x_handle, snap = excluded.snap, squad = excluded.squad,
        event_date = excluded.event_date, updated_at = now();   -- "hidden" is left alone: a reported entry stays hidden

  return public.sapa_going_me(p_device, p_event);
end;
$$;
revoke all on function public.sapa_going_join(uuid, text, date, text, text, boolean) from public;
grant execute on function public.sapa_going_join(uuid, text, date, text, text, boolean) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Public: the lists. Only for a phone that has joined that show (and isn't hidden), only while the show isn't over.
-- People who share more of your upcoming shows come first. Never returns phone IDs.
-- ---------------------------------------------------------------------------
create or replace function public.sapa_going_list(p_device uuid, p_event text, p_squad_only boolean default false,
                                                  p_search text default null, p_offset int default 0, p_limit int default 20)
returns json
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  me    public.going;
  today date := public.sapa_lagos_today();
  q     text := lower(public.sapa_clean_handle(p_search));
  lim   int := greatest(1, least(coalesce(p_limit, 20), 50));
  off   int := greatest(0, least(coalesce(p_offset, 0), 5000));
begin
  select * into me from public.going where device_id = p_device and event_id = p_event;
  if not found then return json_build_object('joined', false); end if;
  if me.event_date < today then return json_build_object('joined', true, 'over', true); end if;
  if me.hidden then
    return json_build_object('joined', true, 'hidden', true, 'me', json_build_object('x', me.x_handle, 'snap', me.snap, 'squad', me.squad));
  end if;
  return (
    with mine as (
      select event_id from public.going where device_id = p_device and not hidden and event_date >= today
    ), people as (
      select g.id, g.x_handle, g.snap, g.squad, g.created_at,
             coalesce((select array_agg(o.event_id order by o.event_date, o.event_id) from public.going o
                       where o.device_id = g.device_id and o.event_id <> p_event and not o.hidden and o.event_date >= today
                         and o.event_id in (select event_id from mine)), '{}') as shared
      from public.going g
      where g.event_id = p_event and not g.hidden and g.event_date >= today and g.device_id <> p_device
        and (not coalesce(p_squad_only, false) or g.squad)
        and (q is null or position(q in lower(coalesce(g.x_handle, ''))) > 0 or position(q in coalesce(g.snap, '')) > 0)
    )
    select json_build_object(
      'joined', true,
      'me', json_build_object('x', me.x_handle, 'snap', me.snap, 'squad', me.squad),
      'total', (select count(*) from people),
      'items', coalesce((
        select json_agg(json_build_object('id', p.id, 'x', p.x_handle, 'snap', p.snap, 'squad', p.squad, 'shared', p.shared)
                        order by cardinality(p.shared) desc, p.created_at desc)
        from (select * from people order by cardinality(shared) desc, created_at desc offset off limit lim) p), '[]'::json)
    )
  );
end;
$$;
revoke all on function public.sapa_going_list(uuid, text, boolean, text, int, int) from public;
grant execute on function public.sapa_going_list(uuid, text, boolean, text, int, int) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Public: remove yourself from one show (p_event) or from every show (p_event null). Deletes for good.
-- ---------------------------------------------------------------------------
create or replace function public.sapa_going_remove(p_device uuid, p_event text default null)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare n int;
begin
  delete from public.going where device_id = p_device and (p_event is null or event_id = p_event);
  get diagnostics n = row_count;
  return json_build_object('removed', n);
end;
$$;
revoke all on function public.sapa_going_remove(uuid, text) from public;
grant execute on function public.sapa_going_remove(uuid, text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Public: report an entry. Only someone who joined the same show can report it. The entry hides at once until an admin checks it.
-- ---------------------------------------------------------------------------
create or replace function public.sapa_going_report(p_device uuid, p_id bigint)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  target public.going;
  n int;
begin
  select * into target from public.going where id = p_id;
  if not found then return json_build_object('ok', true); end if;
  if not exists (select 1 from public.going where device_id = p_device and event_id = target.event_id and not hidden) then
    raise exception 'Join this show to report someone on it.' using errcode = '42501';
  end if;
  if target.device_id = p_device then return json_build_object('ok', true); end if;
  select count(*) into n from public.going_reports where device_id = p_device and created_at > now() - interval '1 day';
  if n >= 10 then raise exception 'Too many reports from this phone today.' using errcode = 'P0001'; end if;
  insert into public.going_reports (going_id, device_id) values (p_id, p_device) on conflict do nothing;
  get diagnostics n = row_count;
  if n > 0 then
    update public.going set hidden = true, report_count = report_count + 1, reported_at = now() where id = p_id;
  end if;
  return json_build_object('ok', true);
end;
$$;
revoke all on function public.sapa_going_report(uuid, bigint) from public;
grant execute on function public.sapa_going_report(uuid, bigint) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Admin only: the "Who's going" section of the admin page
-- ---------------------------------------------------------------------------
-- p_scope: 'upcoming', 'past', 'reported' or 'all'
create or replace function public.sapa_admin_going(p_scope text default 'all')
returns json
language plpgsql
stable
security definer
set search_path = public
as $$
declare today date := public.sapa_lagos_today();
begin
  if not public.sapa_is_admin() then raise exception 'not an admin' using errcode = '42501'; end if;
  return json_build_object(
    'today', today,
    'totals', (select json_build_object(
                 'rows',      count(*),
                 'phones',    count(distinct device_id),
                 'x',         count(distinct lower(x_handle)),
                 'snap',      count(distinct snap),
                 'squad',     count(*) filter (where squad),
                 'upcoming',  count(*) filter (where event_date >= today),
                 'past',      count(*) filter (where event_date < today),
                 'hidden',    count(*) filter (where hidden),
                 'reported',  count(*) filter (where report_count > 0))
               from public.going),
    'rows', coalesce((
      select json_agg(t order by t.event_date, t.event_id, t.created_at)
      from (
        select id, created_at, updated_at, event_id, event_date, x_handle, snap, squad, hidden, report_count, reported_at,
               left(device_id::text, 8) as phone   -- a short phone ID, enough to spot one phone adding many handles
        from public.going
        where case coalesce(p_scope, 'all')
                when 'upcoming' then event_date >= today
                when 'past'     then event_date < today
                when 'reported' then report_count > 0
                else true end
        order by event_date, event_id, created_at
        limit 5000
      ) t), '[]'::json),
    'blocked', coalesce((select json_agg(b order by b.created_at desc) from public.going_blocked b), '[]'::json)
  );
end;
$$;
revoke all on function public.sapa_admin_going(text) from public;
grant execute on function public.sapa_admin_going(text) to authenticated;

-- Hide or unhide one entry. Unhiding clears its reports.
create or replace function public.sapa_admin_going_set(p_id bigint, p_hidden boolean)
returns json
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.sapa_is_admin() then raise exception 'not an admin' using errcode = '42501'; end if;
  update public.going
     set hidden = coalesce(p_hidden, true),
         report_count = case when coalesce(p_hidden, true) then report_count else 0 end,
         reported_at  = case when coalesce(p_hidden, true) then reported_at else null end
   where id = p_id;
  if not coalesce(p_hidden, true) then delete from public.going_reports where going_id = p_id; end if;
  return json_build_object('ok', true);
end;
$$;
revoke all on function public.sapa_admin_going_set(bigint, boolean) from public;
grant execute on function public.sapa_admin_going_set(bigint, boolean) to authenticated;

-- Delete one entry for good
create or replace function public.sapa_admin_going_delete(p_id bigint)
returns json
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.sapa_is_admin() then raise exception 'not an admin' using errcode = '42501'; end if;
  delete from public.going where id = p_id;
  return json_build_object('ok', true);
end;
$$;
revoke all on function public.sapa_admin_going_delete(bigint) from public;
grant execute on function public.sapa_admin_going_delete(bigint) to authenticated;

-- Block (or unblock) a handle everywhere. Blocking hides every entry with it and stops it being added again.
create or replace function public.sapa_admin_going_block(p_platform text, p_handle text, p_block boolean default true)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare h text := lower(public.sapa_clean_handle(p_handle));
begin
  if not public.sapa_is_admin() then raise exception 'not an admin' using errcode = '42501'; end if;
  if p_platform not in ('x', 'snap') or h is null then raise exception 'Say which X handle or Snapchat username.' using errcode = '22023'; end if;
  if coalesce(p_block, true) then
    insert into public.going_blocked (platform, handle) values (p_platform, h) on conflict do nothing;
    update public.going set hidden = true
     where (p_platform = 'x' and lower(x_handle) = h) or (p_platform = 'snap' and snap = h);
  else
    delete from public.going_blocked where platform = p_platform and handle = h;
  end if;
  return json_build_object('ok', true);
end;
$$;
revoke all on function public.sapa_admin_going_block(text, text, boolean) from public;
grant execute on function public.sapa_admin_going_block(text, text, boolean) to authenticated;

-- Tell the API about the new functions straight away
notify pgrst, 'reload schema';

-- ---------------------------------------------------------------------------
-- Queries for yourself (run in the SQL editor, never public)
-- ---------------------------------------------------------------------------
-- Everyone who has ever joined, newest first:
--   select event_id, event_date, x_handle, snap, squad, hidden, created_at from going order by created_at desc;
-- Most-joined shows:
--   select event_id, count(*) as people, count(*) filter (where squad) as squad from going group by 1 order by 2 desc;
-- People who joined the most shows:
--   select coalesce(x_handle, snap) as who, count(*) as shows from going group by 1 order by 2 desc limit 20;
