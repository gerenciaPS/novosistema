-- Gestor de escala: conta por convite, vinculos com familias e compartilhamento seletivo.

alter table public.usuarios drop constraint if exists usuarios_tipo_check;
alter table public.usuarios add constraint usuarios_tipo_check check (
  tipo in (
    'familia', 'cuidador', 'tecnico', 'enfermeiro', 'assistente',
    'gestor_escala', 'empresa', 'admin'
  )
);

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
    'familia', 'cuidador', 'tecnico', 'enfermeiro', 'assistente',
    'gestor_escala', 'empresa', 'admin'
  ) then
    raise exception 'tipo de conta invalido';
  end if;

  insert into public.usuarios (
    id, email, tipo, email_verificado, aceite_termos_em
  ) values (
    new.id, lower(new.email), tipo_conta, new.email_confirmed_at is not null, now()
  );
  return new;
end;
$$;

create table public.perfis_gestor_escala (
  usuario_id uuid primary key references public.usuarios(id) on delete cascade,
  nome_completo varchar(160) not null,
  convidado_por uuid not null references public.usuarios(id),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create table public.vinculos_gestor_familia (
  id uuid primary key default gen_random_uuid(),
  gestor_id uuid not null references public.usuarios(id) on delete cascade,
  familia_id uuid not null references public.usuarios(id) on delete cascade,
  estabelecido_por uuid not null references public.usuarios(id),
  origem varchar(20) not null check (origem in ('administrador', 'familia')),
  status varchar(20) not null default 'ativo' check (status in ('ativo', 'revogado')),
  criado_em timestamptz not null default now(),
  revogado_em timestamptz,
  atualizado_em timestamptz not null default now(),
  unique (gestor_id, familia_id)
);

create table public.permissoes_compartilhamento_gestor (
  vinculo_id uuid not null references public.vinculos_gestor_familia(id) on delete cascade,
  categoria varchar(30) not null check (categoria in ('contato_endereco', 'preferencias_rotina')),
  habilitado boolean not null default false,
  concedido_em timestamptz,
  revogado_em timestamptz,
  atualizado_por uuid references public.usuarios(id),
  atualizado_em timestamptz not null default now(),
  primary key (vinculo_id, categoria)
);

create table public.historico_compartilhamento_gestor (
  id uuid primary key default gen_random_uuid(),
  vinculo_id uuid not null references public.vinculos_gestor_familia(id) on delete cascade,
  categoria varchar(30) not null check (categoria in ('contato_endereco', 'preferencias_rotina')),
  habilitado boolean not null,
  alterado_por uuid not null references public.usuarios(id),
  alterado_em timestamptz not null default now()
);

create index vinculos_gestor_familia_idx
on public.vinculos_gestor_familia (familia_id, status, gestor_id);
create index vinculos_gestor_gestor_idx
on public.vinculos_gestor_familia (gestor_id, status, familia_id);
create index historico_compartilhamento_vinculo_idx
on public.historico_compartilhamento_gestor (vinculo_id, alterado_em desc);

create trigger perfis_gestor_atualizar_timestamp before update on public.perfis_gestor_escala
for each row execute function public.atualizar_timestamp();
create trigger vinculos_gestor_atualizar_timestamp before update on public.vinculos_gestor_familia
for each row execute function public.atualizar_timestamp();

create function public.preparar_permissoes_vinculo_gestor()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.permissoes_compartilhamento_gestor (vinculo_id, categoria)
  values (new.id, 'contato_endereco'), (new.id, 'preferencias_rotina')
  on conflict do nothing;
  return new;
end;
$$;

create trigger vinculos_gestor_preparar_permissoes
after insert on public.vinculos_gestor_familia
for each row execute function public.preparar_permissoes_vinculo_gestor();

create function public.vincular_gestor_familia(
  p_gestor_email varchar,
  p_familia_email varchar default null
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_ator uuid := auth.uid();
  v_tipo varchar;
  v_gestor_id uuid;
  v_familia_id uuid;
  v_vinculo_id uuid;
  v_origem varchar;
begin
  select tipo into v_tipo from public.usuarios
  where id = v_ator and deletado_em is null;
  if v_tipo not in ('familia', 'admin') then
    raise exception 'ator_vinculo_nao_autorizado' using errcode = '42501';
  end if;

  select id into v_gestor_id from public.usuarios
  where lower(email) = lower(trim(p_gestor_email))
    and tipo = 'gestor_escala' and deletado_em is null;
  if v_gestor_id is null then
    raise exception 'gestor_escala_nao_encontrado' using errcode = 'P0002';
  end if;

  if v_tipo = 'familia' then
    if p_familia_email is not null and lower(trim(p_familia_email)) <> (
      select lower(email) from public.usuarios where id = v_ator
    ) then
      raise exception 'familia_vinculo_invalida' using errcode = '42501';
    end if;
    v_familia_id := v_ator;
    v_origem := 'familia';
  else
    select id into v_familia_id from public.usuarios
    where lower(email) = lower(trim(p_familia_email))
      and tipo = 'familia' and deletado_em is null;
    if v_familia_id is null then
      raise exception 'familia_vinculo_nao_encontrada' using errcode = 'P0002';
    end if;
    v_origem := 'administrador';
  end if;

  insert into public.vinculos_gestor_familia (
    gestor_id, familia_id, estabelecido_por, origem, status, revogado_em
  ) values (v_gestor_id, v_familia_id, v_ator, v_origem, 'ativo', null)
  on conflict (gestor_id, familia_id) do update set
    estabelecido_por = excluded.estabelecido_por,
    origem = excluded.origem,
    status = 'ativo',
    revogado_em = null
  returning id into v_vinculo_id;
  return v_vinculo_id;
end;
$$;

create function public.revogar_vinculo_gestor(p_vinculo_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_ator uuid := auth.uid();
  v_tipo varchar;
begin
  select tipo into v_tipo from public.usuarios where id = v_ator and deletado_em is null;
  if not exists (
    select 1 from public.vinculos_gestor_familia v
    where v.id = p_vinculo_id and v.status = 'ativo'
      and (v.familia_id = v_ator or v_tipo = 'admin')
  ) then
    raise exception 'vinculo_gestor_invalido' using errcode = '42501';
  end if;
  update public.vinculos_gestor_familia
  set status = 'revogado', revogado_em = now()
  where id = p_vinculo_id;
end;
$$;

create function public.atualizar_compartilhamento_gestor(
  p_vinculo_id uuid,
  p_categoria varchar,
  p_habilitado boolean
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_ator uuid := auth.uid();
begin
  if p_categoria not in ('contato_endereco', 'preferencias_rotina') then
    raise exception 'categoria_compartilhamento_invalida' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.vinculos_gestor_familia
    where id = p_vinculo_id and familia_id = v_ator and status = 'ativo'
  ) then
    raise exception 'vinculo_gestor_invalido' using errcode = '42501';
  end if;

  update public.permissoes_compartilhamento_gestor set
    habilitado = p_habilitado,
    concedido_em = case when p_habilitado then now() else concedido_em end,
    revogado_em = case when p_habilitado then null else now() end,
    atualizado_por = v_ator,
    atualizado_em = now()
  where vinculo_id = p_vinculo_id and categoria = p_categoria;

  insert into public.historico_compartilhamento_gestor (
    vinculo_id, categoria, habilitado, alterado_por
  ) values (p_vinculo_id, p_categoria, p_habilitado, v_ator);
end;
$$;

create function public.listar_meus_vinculos_gestor()
returns table (
  id uuid, gestor_id uuid, gestor_nome varchar, gestor_email varchar,
  familia_id uuid, familia_nome varchar, familia_email varchar,
  origem varchar, status varchar, contato_endereco boolean,
  preferencias_rotina boolean, criado_em timestamptz, revogado_em timestamptz
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    v.id, v.gestor_id, pg.nome_completo, ug.email,
    v.familia_id, coalesce(pf.nome_completo, uf.email), uf.email,
    v.origem, v.status,
    coalesce(bool_or(pc.categoria = 'contato_endereco' and pc.habilitado), false),
    coalesce(bool_or(pc.categoria = 'preferencias_rotina' and pc.habilitado), false),
    v.criado_em, v.revogado_em
  from public.vinculos_gestor_familia v
  join public.usuarios ator on ator.id = auth.uid()
  join public.usuarios ug on ug.id = v.gestor_id
  join public.perfis_gestor_escala pg on pg.usuario_id = v.gestor_id
  join public.usuarios uf on uf.id = v.familia_id
  left join public.perfis_familia pf on pf.usuario_id = v.familia_id
  left join public.permissoes_compartilhamento_gestor pc on pc.vinculo_id = v.id
  where v.familia_id = auth.uid() or v.gestor_id = auth.uid() or ator.tipo = 'admin'
  group by v.id, pg.nome_completo, ug.email, pf.nome_completo, uf.email
  order by v.criado_em desc;
$$;

alter table public.perfis_gestor_escala enable row level security;
alter table public.vinculos_gestor_familia enable row level security;
alter table public.permissoes_compartilhamento_gestor enable row level security;
alter table public.historico_compartilhamento_gestor enable row level security;

create policy perfil_gestor_proprio_select on public.perfis_gestor_escala
for select to authenticated using (usuario_id = (select auth.uid()));
create policy vinculo_gestor_participantes_select on public.vinculos_gestor_familia
for select to authenticated using (
  gestor_id = (select auth.uid()) or familia_id = (select auth.uid())
  or exists (select 1 from public.usuarios where id = (select auth.uid()) and tipo = 'admin')
);
create policy permissoes_gestor_participantes_select on public.permissoes_compartilhamento_gestor
for select to authenticated using (exists (
  select 1 from public.vinculos_gestor_familia v where v.id = vinculo_id
    and (v.gestor_id = (select auth.uid()) or v.familia_id = (select auth.uid()))
));
create policy historico_gestor_familia_select on public.historico_compartilhamento_gestor
for select to authenticated using (exists (
  select 1 from public.vinculos_gestor_familia v where v.id = vinculo_id
    and v.familia_id = (select auth.uid())
));

revoke all on public.perfis_gestor_escala, public.vinculos_gestor_familia,
  public.permissoes_compartilhamento_gestor, public.historico_compartilhamento_gestor
from public, anon, authenticated;
grant select on public.perfis_gestor_escala, public.vinculos_gestor_familia,
  public.permissoes_compartilhamento_gestor, public.historico_compartilhamento_gestor
to authenticated;
grant all on public.perfis_gestor_escala, public.vinculos_gestor_familia,
  public.permissoes_compartilhamento_gestor, public.historico_compartilhamento_gestor
to service_role;

revoke all on function public.vincular_gestor_familia(varchar, varchar),
  public.revogar_vinculo_gestor(uuid),
  public.atualizar_compartilhamento_gestor(uuid, varchar, boolean),
  public.listar_meus_vinculos_gestor()
from public, anon;
grant execute on function public.vincular_gestor_familia(varchar, varchar),
  public.revogar_vinculo_gestor(uuid),
  public.atualizar_compartilhamento_gestor(uuid, varchar, boolean),
  public.listar_meus_vinculos_gestor()
to authenticated;
