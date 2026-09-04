-- Pagadores operacionais separados do fluxo financeiro existente.

create table public.pagadores_escala (
  id uuid primary key default gen_random_uuid(),
  tipo varchar(20) not null check (tipo in ('empresa', 'familia')),
  familia_id uuid references public.usuarios(id) on delete cascade,
  nome varchar(160) not null,
  documento varchar(14),
  status varchar(20) not null default 'pendente' check (status in ('pendente', 'ativo', 'inativo')),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  constraint pagador_familia_coerente check (
    (tipo = 'familia' and familia_id is not null and documento ~ '^\d{11}$')
    or (tipo = 'empresa' and familia_id is null and (documento is null or documento ~ '^\d{14}$'))
  )
);

create unique index pagadores_escala_familia_idx
on public.pagadores_escala (familia_id) where tipo = 'familia';
create unique index pagadores_escala_documento_idx
on public.pagadores_escala (documento) where documento is not null;
create unique index pagador_empresa_unico_idx
on public.pagadores_escala (tipo) where tipo = 'empresa';

create trigger pagadores_escala_atualizar_timestamp
before update on public.pagadores_escala
for each row execute function public.atualizar_timestamp();

insert into public.pagadores_escala (tipo, nome, status)
values ('empresa', 'Presença Saúde', 'pendente');

insert into public.pagadores_escala (tipo, familia_id, nome, documento, status)
select 'familia', pf.usuario_id, pf.nome_completo, trim(pf.cpf), 'ativo'
from public.perfis_familia pf
on conflict (familia_id) where tipo = 'familia' do update set
  nome = excluded.nome, documento = excluded.documento, status = 'ativo';

create function public.sincronizar_pagador_familia()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.pagadores_escala (tipo, familia_id, nome, documento, status)
  values ('familia', new.usuario_id, new.nome_completo, trim(new.cpf), 'ativo')
  on conflict (familia_id) where tipo = 'familia' do update set
    nome = excluded.nome, documento = excluded.documento, status = 'ativo';
  return new;
end;
$$;

create trigger perfis_familia_sincronizar_pagador
after insert or update of nome_completo, cpf on public.perfis_familia
for each row execute function public.sincronizar_pagador_familia();

alter table public.escalas_assistencia
add column pagador_escala_id uuid references public.pagadores_escala(id);
alter table public.plantoes
add column pagador_escala_id uuid references public.pagadores_escala(id);

update public.escalas_assistencia e set pagador_escala_id = p.id
from public.pagadores_escala p
where p.tipo = 'familia' and p.familia_id = e.familia_id;
update public.plantoes pl set pagador_escala_id = p.id
from public.pagadores_escala p
where p.tipo = 'familia' and p.familia_id = pl.familia_id;

create index escalas_assistencia_pagador_idx
on public.escalas_assistencia (pagador_escala_id, status, data_inicio);
create index plantoes_pagador_semana_idx
on public.plantoes (pagador_escala_id, profissional_id, inicio)
where deletado_em is null and profissional_id is not null;

create function public.atribuir_pagador_familia_padrao()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.pagador_escala_id is null then
    select id into new.pagador_escala_id
    from public.pagadores_escala
    where tipo = 'familia' and familia_id = new.familia_id and status = 'ativo';
  end if;
  if new.pagador_escala_id is null then
    raise exception 'pagador_familia_nao_configurado' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger escalas_assistencia_atribuir_pagador
before insert on public.escalas_assistencia
for each row execute function public.atribuir_pagador_familia_padrao();
create trigger plantoes_atribuir_pagador
before insert on public.plantoes
for each row execute function public.atribuir_pagador_familia_padrao();

create function public.validar_pagador_contexto_assistencia()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
declare
  v_pagador public.pagadores_escala%rowtype;
begin
  select * into v_pagador from public.pagadores_escala where id = new.pagador_escala_id;
  if v_pagador.id is null or v_pagador.status <> 'ativo' then
    raise exception 'pagador_escala_inativo' using errcode = 'P0001';
  end if;
  if v_pagador.tipo = 'familia' and v_pagador.familia_id <> new.familia_id then
    raise exception 'pagador_familia_incompativel' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger escalas_assistencia_validar_pagador
before insert or update of pagador_escala_id, familia_id on public.escalas_assistencia
for each row execute function public.validar_pagador_contexto_assistencia();
create trigger plantoes_validar_pagador
before insert or update of pagador_escala_id, familia_id on public.plantoes
for each row execute function public.validar_pagador_contexto_assistencia();

create function public.listar_pagadores_gestao()
returns table (
  id uuid, tipo varchar, nome varchar, documento varchar,
  documento_cadastrado boolean, familia_id uuid, status varchar
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    p.id, p.tipo, p.nome,
    case when ator.tipo = 'admin' then p.documento else null end,
    p.documento is not null,
    p.familia_id, p.status
  from public.pagadores_escala p
  join public.usuarios ator on ator.id = auth.uid()
  where ator.tipo = 'admin'
    or (ator.tipo = 'familia' and p.familia_id = ator.id)
    or (
      ator.tipo = 'gestor_escala'
      and p.status = 'ativo'
      and (
        p.tipo = 'empresa'
        or exists (
          select 1 from public.vinculos_gestor_familia v
          where v.gestor_id = ator.id and v.familia_id = p.familia_id and v.status = 'ativo'
        )
      )
    )
  order by p.tipo, p.nome;
$$;

create function public.atualizar_pagador_empresa(p_nome varchar, p_cnpj varchar)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_id uuid;
begin
  if not exists (
    select 1 from public.usuarios where id = auth.uid() and tipo = 'admin' and deletado_em is null
  ) then
    raise exception 'administrador_nao_autorizado' using errcode = '42501';
  end if;
  if p_cnpj !~ '^\d{14}$' then
    raise exception 'cnpj_invalido' using errcode = '22023';
  end if;
  update public.pagadores_escala set
    nome = trim(p_nome), documento = p_cnpj, status = 'ativo'
  where tipo = 'empresa'
  returning id into v_id;
  return v_id;
end;
$$;

alter table public.pagadores_escala enable row level security;
revoke all on public.pagadores_escala from public, anon, authenticated;
grant all on public.pagadores_escala to service_role;
revoke all on function public.listar_pagadores_gestao(),
  public.atualizar_pagador_empresa(varchar, varchar)
from public, anon;
grant execute on function public.listar_pagadores_gestao(),
  public.atualizar_pagador_empresa(varchar, varchar)
to authenticated;
