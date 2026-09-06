create type public.app_role as enum ('user', 'admin');

create table public.user_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role public.app_role not null default 'user'
);

alter table public.user_roles enable row level security;

-- A signed-in user only needs to discover their own role. Role assignment
-- remains an administrative database operation: there are deliberately no
-- client INSERT, UPDATE, or DELETE policies or grants on this table.
create policy "user_roles_select_own" on public.user_roles
  for select to authenticated
  using ((select auth.uid()) = user_id);

revoke all on public.user_roles from anon, authenticated;
grant select on public.user_roles to authenticated;

-- Existing accounts fail closed in the application even without a row, but
-- backfilling makes the database model complete and gives every current user
-- the same explicit default as future registrations.
insert into public.user_roles (user_id, role)
select id, 'user'::public.app_role
from auth.users
on conflict (user_id) do nothing;

-- Extend the existing auth.users trigger rather than adding a competing
-- registration path. The browser supplies no role and cannot choose one.
create or replace function public.handle_new_user_profile()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, nullif(new.raw_user_meta_data ->> 'display_name', ''))
  on conflict (id) do nothing;

  insert into public.user_roles (user_id, role)
  values (new.id, 'user'::public.app_role)
  on conflict (user_id) do nothing;

  return new;
end;
$$;
