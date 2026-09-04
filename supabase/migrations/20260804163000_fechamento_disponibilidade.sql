-- Fechamento mensal: lacunas reais da escala e marcação explícita de não necessidade.

create function public.listar_espacos_fechamento_gestao(p_pagador_id uuid, p_mes date)
returns table (
  id uuid, paciente_id uuid, paciente_nome varchar, pagador_id uuid,
  inicio timestamptz, fim timestamptz, data_local date, turno varchar,
  situacao varchar, pode_alterar_necessidade boolean
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    e.id, e.paciente_id, p.nome_completo, a.pagador_escala_id,
    e.inicio, e.fim, (e.inicio at time zone 'America/Sao_Paulo')::date,
    case when e.tipo_turno = 'noturno_12h' then 'noturno'::varchar else 'diurno'::varchar end,
    case
      when e.status = 'folga_escala' then 'folga'::varchar
      when e.status = 'desativado'
        and e.motivo_desativacao = 'Não necessário para fechamento da escala'
        then 'nao_necessario'::varchar
      when e.status = 'desativado' then 'desativado'::varchar
      when e.status = 'familiar' or exists (
        select 1 from public.plantoes pl
        where pl.espaco_escala_id = e.id and pl.deletado_em is null
          and pl.status not in ('cancelado', 'recusado', 'expirado', 'sem_acordo')
      ) then 'coberto'::varchar
      else 'aberto'::varchar
    end,
    (
      e.status = 'vago'
      and not exists (
        select 1 from public.plantoes pl
        where pl.espaco_escala_id = e.id and pl.deletado_em is null
          and pl.status not in ('cancelado', 'recusado', 'expirado', 'sem_acordo')
      )
    ) or (
      e.status = 'desativado'
      and e.motivo_desativacao = 'Não necessário para fechamento da escala'
    )
  from public.espacos_escala e
  join public.escalas_assistencia a on a.id = e.escala_id
  join public.pacientes p on p.id = e.paciente_id
  join public.usuarios ator on ator.id = auth.uid()
  where ator.tipo in ('gestor_escala', 'admin')
    and a.pagador_escala_id = p_pagador_id
    and p_mes = date_trunc('month', p_mes)::date
    and (e.inicio at time zone 'America/Sao_Paulo')::date >= p_mes
    and (e.inicio at time zone 'America/Sao_Paulo')::date < (p_mes + interval '1 month')::date
    and (
      ator.tipo = 'admin'
      or exists (
        select 1 from public.vinculos_gestor_familia v
        where v.gestor_id = ator.id and v.familia_id = e.familia_id and v.status = 'ativo'
      )
    )
  order by e.inicio, p.nome_completo;
$$;

create function public.atualizar_necessidade_espaco_gestor(
  p_espaco_id uuid,
  p_necessario boolean
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_ator uuid := auth.uid();
  v_tipo varchar;
  v_espaco public.espacos_escala%rowtype;
begin
  select tipo into v_tipo from public.usuarios
  where id = v_ator and deletado_em is null;
  if v_tipo not in ('gestor_escala', 'admin') then
    raise exception 'gestor_nao_autorizado' using errcode = '42501';
  end if;

  select * into v_espaco from public.espacos_escala
  where id = p_espaco_id for update;
  if v_espaco.id is null then
    raise exception 'espaco_nao_encontrado' using errcode = 'P0002';
  end if;
  if v_tipo = 'gestor_escala' and not exists (
    select 1 from public.vinculos_gestor_familia v
    where v.gestor_id = v_ator and v.familia_id = v_espaco.familia_id and v.status = 'ativo'
  ) then
    raise exception 'gestor_sem_vinculo_familia' using errcode = '42501';
  end if;

  if p_necessario then
    if v_espaco.status <> 'desativado'
      or v_espaco.motivo_desativacao <> 'Não necessário para fechamento da escala' then
      raise exception 'espaco_nao_marcado_como_nao_necessario' using errcode = 'P0001';
    end if;
    update public.espacos_escala
    set status = 'vago', motivo_desativacao = null
    where id = p_espaco_id;
  else
    if v_espaco.status <> 'vago' then
      raise exception 'espaco_nao_disponivel' using errcode = 'P0001';
    end if;
    if exists (
      select 1 from public.plantoes pl
      where pl.espaco_escala_id = p_espaco_id and pl.deletado_em is null
        and pl.status not in ('cancelado', 'recusado', 'expirado', 'sem_acordo')
    ) then
      raise exception 'espaco_com_profissional' using errcode = 'P0001';
    end if;
    update public.espacos_escala
    set status = 'desativado',
        motivo_desativacao = 'Não necessário para fechamento da escala',
        familiar_nome = null, familiar_vinculo = null, familiar_telefone = null
    where id = p_espaco_id;
  end if;
  return p_espaco_id;
end;
$$;

revoke all on function public.listar_espacos_fechamento_gestao(uuid, date),
  public.atualizar_necessidade_espaco_gestor(uuid, boolean)
from public, anon;
grant execute on function public.listar_espacos_fechamento_gestao(uuid, date),
  public.atualizar_necessidade_espaco_gestor(uuid, boolean)
to authenticated;
