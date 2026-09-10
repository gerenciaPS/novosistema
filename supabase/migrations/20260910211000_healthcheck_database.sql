create or replace function public.healthcheck_database()
returns boolean
language sql
stable
set search_path = public, pg_temp
as $$
  select true;
$$;

revoke all on function public.healthcheck_database() from public, anon, authenticated;
grant execute on function public.healthcheck_database() to anon, authenticated, service_role;

