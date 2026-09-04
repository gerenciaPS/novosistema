-- O aceite pertence somente ao terceiro plantao confirmado (ou posterior), nunca aos dois primeiros.

create or replace function public.confirmar_risco_limite_semanal(p_plantao_id uuid)
returns public.aceites_risco_limite_semanal
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_ator uuid := auth.uid();
  v_tipo varchar;
  v_plantao public.plantoes%rowtype;
  v_semana date;
  v_quantidade integer;
  v_ordem integer;
  v_aceite public.aceites_risco_limite_semanal%rowtype;
begin
  select tipo into v_tipo from public.usuarios
  where id = v_ator and deletado_em is null;
  select * into v_plantao from public.plantoes
  where id = p_plantao_id and deletado_em is null and profissional_id is not null;
  if v_plantao.id is null then
    raise exception 'plantao_nao_encontrado' using errcode = 'P0002';
  end if;
  if not (
    v_tipo = 'admin'
    or (v_tipo = 'familia' and v_plantao.familia_id = v_ator)
    or (
      v_tipo = 'gestor_escala' and exists (
        select 1 from public.vinculos_gestor_familia v
        where v.gestor_id = v_ator and v.familia_id = v_plantao.familia_id and v.status = 'ativo'
      )
    )
  ) then
    raise exception 'confirmacao_risco_nao_autorizada' using errcode = '42501';
  end if;
  if v_plantao.status not in ('agendado', 'em_andamento', 'finalizado') then
    raise exception 'plantao_ainda_nao_confirmado' using errcode = 'P0001';
  end if;

  v_semana := date_trunc('week', v_plantao.inicio at time zone 'America/Sao_Paulo')::date;
  perform pg_advisory_xact_lock(hashtextextended(
    v_plantao.profissional_id::text || ':' || v_plantao.pagador_escala_id::text || ':' || v_semana::text,
    2036
  ));
  select count(*) into v_quantidade from public.plantoes p
  where p.profissional_id = v_plantao.profissional_id
    and p.pagador_escala_id = v_plantao.pagador_escala_id
    and p.deletado_em is null
    and p.status in ('agendado', 'em_andamento', 'finalizado')
    and (p.inicio at time zone 'America/Sao_Paulo')::date >= v_semana
    and (p.inicio at time zone 'America/Sao_Paulo')::date < v_semana + 7;
  select count(*) into v_ordem from public.plantoes p
  where p.profissional_id = v_plantao.profissional_id
    and p.pagador_escala_id = v_plantao.pagador_escala_id
    and p.deletado_em is null
    and p.status in ('agendado', 'em_andamento', 'finalizado')
    and (p.inicio at time zone 'America/Sao_Paulo')::date >= v_semana
    and (p.inicio at time zone 'America/Sao_Paulo')::date < v_semana + 7
    and (p.inicio, p.id) <= (v_plantao.inicio, v_plantao.id);
  if v_quantidade <= 2 or v_ordem <= 2 then
    raise exception 'plantao_nao_excede_limite_semanal' using errcode = 'P0001';
  end if;

  insert into public.aceites_risco_limite_semanal (
    plantao_id, profissional_id, pagador_escala_id, semana_inicio,
    quantidade_confirmada, confirmado_por, detalhes
  ) values (
    v_plantao.id, v_plantao.profissional_id, v_plantao.pagador_escala_id,
    v_semana, v_quantidade, v_ator,
    jsonb_build_object(
      'regra', 'mais_de_dois_plantoes_confirmados_por_semana_e_pagador',
      'ordemNaSemana', v_ordem,
      'fuso', 'America/Sao_Paulo'
    )
  )
  on conflict (plantao_id) do update set
    profissional_id = excluded.profissional_id,
    pagador_escala_id = excluded.pagador_escala_id,
    semana_inicio = excluded.semana_inicio,
    quantidade_confirmada = excluded.quantidade_confirmada,
    confirmado_por = excluded.confirmado_por,
    confirmado_em = now(),
    detalhes = excluded.detalhes
  returning * into v_aceite;
  return v_aceite;
end;
$$;
