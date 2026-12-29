-- DRAFT: NOT APPLIED. Kept outside supabase/migrations so no tool runs it.
-- To adopt it, move it there with a dated name after running step 1.
--
-- Anyone can insert analytics rows with the public key, and any signed-in
-- player can write their own game rows, so the database has to set the limits.
-- These cap the size of one row. They do not cap how many rows are sent.
--
-- Largest full 16-hand match in 290 simulations (2026-12-29): about 172 KB as
-- Postgres text. result: under 100 bytes. The limits leave plenty of room for
-- growth, and a save over the limit stays on the player's device as today.

-- STEP 1. Read-only: check real rows first. Every value must be below its limit.
-- select count(*) as games,
--        max(octet_length(state_json::text)) as largest_save,         -- 1048576
--        percentile_cont(0.5) within group (order by octet_length(state_json::text)) as median_save,
--        max(octet_length(result::text)) as largest_result,           -- 8192
--        max(octet_length(final_score::text)) as largest_final_score  -- 1024
-- from public.game_sessions;
-- select count(*) as events,
--        max(octet_length(visitor_id)) as visitor_id,                 -- 64
--        max(octet_length(session_id)) as session_id,                 -- 64
--        max(octet_length(event_name)) as event_name,                 -- 64
--        max(octet_length(properties::text)) as properties,           -- 1024
--        count(*) filter (where jsonb_typeof(properties) <> 'object') as not_objects  -- 0
-- from public.analytics_events;

-- STEP 2. "not valid" adds each limit without scanning old rows, so the tables
-- are locked only for a moment. New and updated rows are checked immediately.
begin;
set local lock_timeout = '5s';

alter table public.game_sessions
  add constraint game_sessions_state_json_size check (octet_length(state_json::text) <= 1048576) not valid,
  add constraint game_sessions_result_size check (octet_length(result::text) <= 8192) not valid,
  add constraint game_sessions_final_score_size check (octet_length(final_score::text) <= 1024) not valid;

alter table public.analytics_events
  add constraint analytics_events_visitor_id_size check (octet_length(visitor_id) <= 64) not valid,
  add constraint analytics_events_session_id_size check (octet_length(session_id) <= 64) not valid,
  add constraint analytics_events_event_name_size check (octet_length(event_name) <= 64) not valid,
  add constraint analytics_events_properties_size check (jsonb_typeof(properties) = 'object' and octet_length(properties::text) <= 1024) not valid;

commit;

-- STEP 3. Confirms the old rows too. It fails, changing nothing, if one is over.
alter table public.game_sessions validate constraint game_sessions_state_json_size;
alter table public.game_sessions validate constraint game_sessions_result_size;
alter table public.game_sessions validate constraint game_sessions_final_score_size;
alter table public.analytics_events validate constraint analytics_events_visitor_id_size;
alter table public.analytics_events validate constraint analytics_events_session_id_size;
alter table public.analytics_events validate constraint analytics_events_event_name_size;
alter table public.analytics_events validate constraint analytics_events_properties_size;
