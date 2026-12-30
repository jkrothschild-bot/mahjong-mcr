-- Administrator-only player report over analytics_events.
--
-- Clients still cannot read analytics_events. Administrators reach it only
-- through the functions below, each of which checks the caller's role itself.
-- Running this file twice is safe.

-- Browsers an administrator has marked as their own, so that their play as a
-- guest is not mistaken for a tester's.
create table if not exists public.analytics_own_visitors (
  visitor_id text primary key,
  marked_at timestamptz not null default now()
);

-- When each administrator last marked the report as seen.
create table if not exists public.player_report_seen (
  user_id uuid primary key references auth.users(id) on delete cascade,
  seen_at timestamptz not null
);

alter table public.analytics_own_visitors enable row level security;
alter table public.player_report_seen enable row level security;
revoke all on public.analytics_own_visitors, public.player_report_seen from anon, authenticated;

create index if not exists analytics_events_visitor_idx on public.analytics_events(visitor_id);

create or replace function public.require_admin()
returns void
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.user_roles
    where user_id = (select auth.uid()) and role = 'admin'::public.app_role
  ) then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
end;
$$;

-- One entry per browser active since p_since (null means all time). A browser
-- is "own" if an administrator ever signed in on it, or if it was marked.
-- Telemetry is untrusted, so the list is capped at the 500 most recent.
create or replace function public.admin_player_report(p_since timestamptz default null)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  result jsonb;
begin
  perform public.require_admin();

  with visitors as (
    select
      e.visitor_id,
      min(e.created_at) as first_seen,
      max(e.created_at) as last_seen,
      min(e.created_at) filter (where e.event_name in ('game_started', 'saved_game_resumed', 'hand_started', 'hand_completed')) as first_played,
      count(distinct e.session_id) as visits,
      count(*) filter (where e.event_name = 'game_started') as games_started,
      count(*) filter (where e.event_name = 'hand_completed') as hands_finished,
      count(*) filter (where e.event_name = 'hint_viewed') as hints_opened,
      bool_or(e.user_id is not null) as has_account,
      bool_or(e.user_id in (select r.user_id from public.user_roles r where r.role = 'admin'::public.app_role)) as admin_signed_in
    from public.analytics_events e
    group by e.visitor_id
    having p_since is null or max(e.created_at) >= p_since
  ), recent as (
    select * from visitors order by last_seen desc limit 500
  )
  select jsonb_build_object(
    'generated_at', now(),
    'seen_at', (select s.seen_at from public.player_report_seen s where s.user_id = (select auth.uid())),
    'total', (select count(*) from visitors),
    'visitors', coalesce((
      select jsonb_agg(jsonb_build_object(
        'visitor_id', r.visitor_id,
        'first_seen', r.first_seen,
        'last_seen', r.last_seen,
        'first_played', r.first_played,
        'visits', r.visits,
        'games_started', r.games_started,
        'hands_finished', r.hands_finished,
        'hints_opened', r.hints_opened,
        'has_account', r.has_account,
        'own', case
          when coalesce(r.admin_signed_in, false) then 'signed_in'
          when o.visitor_id is not null then 'marked'
        end
      ) order by r.last_seen desc)
      from recent r left join public.analytics_own_visitors o using (visitor_id)
    ), '[]'::jsonb)
  ) into result;
  return result;
end;
$$;

create or replace function public.admin_set_own_visitor(p_visitor_id text, p_own boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform public.require_admin();
  if p_own then
    insert into public.analytics_own_visitors (visitor_id) values (p_visitor_id)
    on conflict (visitor_id) do nothing;
  else
    delete from public.analytics_own_visitors where visitor_id = p_visitor_id;
  end if;
end;
$$;

-- Takes the time the report was generated, not now(), so anyone who starts
-- playing while the page is open still shows as new next time.
create or replace function public.admin_mark_players_seen(p_seen_at timestamptz)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform public.require_admin();
  insert into public.player_report_seen (user_id, seen_at)
  values ((select auth.uid()), least(p_seen_at, now()))
  on conflict (user_id) do update set seen_at = excluded.seen_at;
end;
$$;

revoke all on function public.require_admin() from public, anon, authenticated;
revoke all on function public.admin_player_report(timestamptz) from public, anon;
revoke all on function public.admin_set_own_visitor(text, boolean) from public, anon;
revoke all on function public.admin_mark_players_seen(timestamptz) from public, anon;
grant execute on function public.admin_player_report(timestamptz) to authenticated;
grant execute on function public.admin_set_own_visitor(text, boolean) to authenticated;
grant execute on function public.admin_mark_players_seen(timestamptz) to authenticated;
