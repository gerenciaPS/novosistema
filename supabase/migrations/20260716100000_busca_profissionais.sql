-- Modulo 04: coordenadas profissionais e favoritos da familia.

alter table public.perfis_profissional
add column latitude numeric(9,6) check (latitude is null or latitude between -90 and 90),
add column longitude numeric(9,6) check (longitude is null or longitude between -180 and 180);

create table public.favoritos (
  familia_id uuid not null references public.usuarios(id) on delete cascade,
  profissional_id uuid not null references public.usuarios(id) on delete cascade,
  criado_em timestamptz not null default now(),
  primary key (familia_id, profissional_id),
  check (familia_id <> profissional_id)
);

create index favoritos_profissional_idx on public.favoritos (profissional_id);

alter table public.favoritos enable row level security;

create policy favoritos_familia_select
on public.favoritos for select to authenticated
using (familia_id = (select auth.uid()));

create policy favoritos_familia_insert
on public.favoritos for insert to authenticated
with check (familia_id = (select auth.uid()));

create policy favoritos_familia_delete
on public.favoritos for delete to authenticated
using (familia_id = (select auth.uid()));

revoke all on public.favoritos from public, anon, authenticated;
grant select, insert, delete on public.favoritos to authenticated;
grant all on public.favoritos to service_role;
