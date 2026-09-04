-- Modulo 01: perfil de aplicacao vinculado ao Supabase Auth.

create or replace function public.atualizar_timestamp()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  new.atualizado_em = now();
  return new;
end;
$$;

create table public.usuarios (
  id uuid primary key references auth.users(id) on delete cascade,
  email varchar(200) not null unique,
  tipo varchar(20) not null check (
    tipo in ('familia', 'cuidador', 'tecnico', 'enfermeiro', 'assistente', 'empresa', 'admin')
  ),
  perfil_completo boolean not null default false,
  email_verificado boolean not null default false,
  mfa_ativo boolean not null default false,
  ultimo_login timestamptz,
  aceite_termos_em timestamptz not null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  deletado_em timestamptz
);

comment on table public.usuarios is 'Perfil da aplicacao vinculado a auth.users';
comment on column public.usuarios.id is 'Mesmo identificador da conta no Supabase Auth';
comment on column public.usuarios.tipo is 'Papel de negocio da conta';

create trigger usuarios_atualizar_timestamp
before update on public.usuarios
for each row execute function public.atualizar_timestamp();

create or replace function public.criar_usuario_apos_signup()
returns trigger
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  tipo_conta text := new.raw_user_meta_data ->> 'tipo';
begin
  if tipo_conta is null or tipo_conta not in (
    'familia', 'cuidador', 'tecnico', 'enfermeiro', 'assistente', 'empresa', 'admin'
  ) then
    raise exception 'tipo de conta invalido';
  end if;

  insert into public.usuarios (
    id,
    email,
    tipo,
    email_verificado,
    aceite_termos_em
  ) values (
    new.id,
    lower(new.email),
    tipo_conta,
    new.email_confirmed_at is not null,
    now()
  );

  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.criar_usuario_apos_signup();

create or replace function public.sincronizar_usuario_apos_auth_update()
returns trigger
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
begin
  update public.usuarios
  set
    email = lower(new.email),
    email_verificado = new.email_confirmed_at is not null
  where id = new.id;

  return new;
end;
$$;

create trigger on_auth_user_updated
after update of email, email_confirmed_at on auth.users
for each row execute function public.sincronizar_usuario_apos_auth_update();

alter table public.usuarios enable row level security;

create policy usuarios_self_select
on public.usuarios
for select
to authenticated
using (id = (select auth.uid()) and deletado_em is null);

revoke all on table public.usuarios from anon, authenticated;
grant select on table public.usuarios to authenticated;

create or replace function public.registrar_ultimo_login()
returns void
language sql
security definer
set search_path = public, auth, pg_temp
as $$
  update public.usuarios
  set ultimo_login = now()
  where id = (select auth.uid());
$$;

revoke all on function public.registrar_ultimo_login() from public, anon;
grant execute on function public.registrar_ultimo_login() to authenticated;
