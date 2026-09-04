-- Auditoria imutável de criação, edição e exclusão de plantões.

create table public.escala_auditoria (
  id uuid primary key default gen_random_uuid(),
  plantao_id uuid not null,
  familia_id uuid not null references public.usuarios(id),
  profissional_id uuid references public.usuarios(id),
  pagador_escala_id uuid references public.pagadores_escala(id),
  ator_id uuid references public.usuarios(id),
  acao varchar(20) not null check (acao in ('criado', 'editado', 'excluido')),
  estado_anterior jsonb not null default '{}'::jsonb,
  estado_novo jsonb not null default '{}'::jsonb,
  criado_em timestamptz not null default now()
);

create index escala_auditoria_filtros_idx
on public.escala_auditoria (familia_id, criado_em desc, profissional_id, pagador_escala_id);

alter table public.escala_auditoria enable row level security;
revoke all on public.escala_auditoria from public, anon, authenticated;
grant all on public.escala_auditoria to service_role;

create function public.auditar_alteracao_plantao()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_acao varchar;
  v_atual jsonb;
  v_anterior jsonb;
begin
  if tg_op = 'INSERT' then
    v_acao := 'criado';
    v_atual := to_jsonb(new);
    v_anterior := '{}'::jsonb;
  elsif tg_op = 'DELETE' then
    v_acao := 'excluido';
    v_atual := '{}'::jsonb;
    v_anterior := to_jsonb(old);
  else
    v_acao := case
      when old.deletado_em is null and new.deletado_em is not null then 'excluido'
      else 'editado'
    end;
    v_atual := to_jsonb(new);
    v_anterior := to_jsonb(old);
  end if;

  insert into public.escala_auditoria (
    plantao_id, familia_id, profissional_id, pagador_escala_id,
    ator_id, acao, estado_anterior, estado_novo
  ) values (
    coalesce(new.id, old.id),
    coalesce(new.familia_id, old.familia_id),
    coalesce(new.profissional_id, old.profissional_id),
    coalesce(new.pagador_escala_id, old.pagador_escala_id),
    auth.uid(), v_acao, v_anterior, v_atual
  );
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

create trigger plantoes_auditar_gestao
after insert or update or delete on public.plantoes
for each row execute function public.auditar_alteracao_plantao();

create function public.listar_auditoria_gestao(
  p_inicio date,
  p_fim date,
  p_profissional_id uuid default null,
  p_pagador_id uuid default null,
  p_ator_id uuid default null
)
returns table (
  id uuid, plantao_id uuid, acao varchar, profissional_id uuid,
  profissional_nome varchar, pagador_id uuid, pagador_nome varchar,
  ator_id uuid, ator_email varchar, inicio_plantao timestamptz,
  status_anterior varchar, status_novo varchar, criado_em timestamptz
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    a.id, a.plantao_id, a.acao, a.profissional_id,
    pp.nome_completo, a.pagador_escala_id, pg.nome,
    a.ator_id, ator.email,
    coalesce(
      nullif(a.estado_novo ->> 'inicio', '')::timestamptz,
      nullif(a.estado_anterior ->> 'inicio', '')::timestamptz
    ),
    nullif(a.estado_anterior ->> 'status', ''),
    nullif(a.estado_novo ->> 'status', ''),
    a.criado_em
  from public.escala_auditoria a
  join public.usuarios solicitante on solicitante.id = auth.uid()
  left join public.perfis_profissional pp on pp.usuario_id = a.profissional_id
  left join public.pagadores_escala pg on pg.id = a.pagador_escala_id
  left join public.usuarios ator on ator.id = a.ator_id
  where solicitante.tipo in ('gestor_escala', 'admin')
    and (a.criado_em at time zone 'America/Sao_Paulo')::date >= p_inicio
    and (a.criado_em at time zone 'America/Sao_Paulo')::date <= p_fim
    and (p_profissional_id is null or a.profissional_id = p_profissional_id)
    and (p_pagador_id is null or a.pagador_escala_id = p_pagador_id)
    and (p_ator_id is null or a.ator_id = p_ator_id)
    and (
      solicitante.tipo = 'admin'
      or exists (
        select 1 from public.vinculos_gestor_familia v
        where v.gestor_id = solicitante.id and v.familia_id = a.familia_id and v.status = 'ativo'
      )
    )
  order by a.criado_em desc
  limit 500;
$$;

revoke all on function public.listar_auditoria_gestao(date, date, uuid, uuid, uuid)
from public, anon;
grant execute on function public.listar_auditoria_gestao(date, date, uuid, uuid, uuid)
to authenticated;
