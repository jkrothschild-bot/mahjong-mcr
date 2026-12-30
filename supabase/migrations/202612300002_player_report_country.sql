-- Adds the country each event came from to the player report.
-- Run after 202612300001_player_report.sql. Running this file twice is safe.

-- Two-letter country code only. The IP address is never stored.
alter table public.analytics_events add column if not exists country text;

-- Supabase's API sits behind Cloudflare, which adds a cf-ipcountry header.
-- Supabase does not document that header, so a missing or malformed one leaves
-- the country empty and never blocks the event. Any value the client sends is
-- overwritten. XX (unknown) and T1 (Tor) are not countries.
create or replace function public.set_analytics_country()
returns trigger
language plpgsql set search_path = ''
as $$
declare
  code text;
begin
  new.country := null;
  begin
    code := upper(nullif(current_setting('request.headers', true), '')::json ->> 'cf-ipcountry');
    if code ~ '^[A-Z]{2}$' and code <> 'XX' then
      new.country := code;
    end if;
  exception when others then
    null;
  end;
  return new;
end;
$$;

revoke all on function public.set_analytics_country() from public, anon, authenticated;

drop trigger if exists analytics_events_set_country on public.analytics_events;
create trigger analytics_events_set_country before insert on public.analytics_events
  for each row execute function public.set_analytics_country();

-- As before, plus the most recent known country for each browser.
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
      (array_agg(e.country order by e.created_at desc) filter (where e.country is not null))[1] as country,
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
        'country', r.country,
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
