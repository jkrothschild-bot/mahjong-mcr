-- Adds time on the site and time playing to the player report.
-- Run after 202612300002_player_report_country.sql. Running it twice is safe.
--
-- The app sends a time_spent event about every 30 seconds of active use.
-- Telemetry is untrusted, so each event counts for 60 seconds at most.
create or replace function public.admin_player_report(p_since timestamptz default null)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  result jsonb;
begin
  perform public.require_admin();

  with events as (
    select ev.*,
      case when ev.event_name = 'time_spent' and jsonb_typeof(ev.properties -> 'seconds') = 'number'
        then least(greatest((ev.properties ->> 'seconds')::numeric, 0), 60) end as seconds
    from public.analytics_events ev
  ), visitors as (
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
      round(sum(e.seconds)) as site_seconds,
      round(sum(e.seconds) filter (where e.properties -> 'playing' = 'true'::jsonb)) as play_seconds,
      bool_or(e.user_id is not null) as has_account,
      bool_or(e.user_id in (select r.user_id from public.user_roles r where r.role = 'admin'::public.app_role)) as admin_signed_in
    from events e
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
        'site_seconds', r.site_seconds,
        'play_seconds', r.play_seconds,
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
