-- Seleciona explicitamente a unica escala vigente e permite excluir configuracoes encerradas.

create or replace function public.ativar_escala_assistencia(
  p_escala_id uuid,
  p_paciente_id uuid,
  p_data_inicio date,
  p_data_fim date,
  p_configuracao jsonb,
  p_ocorrencias jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_familia_id uuid := auth.uid();
  v_escala public.escalas_assistencia%rowtype;
  v_conflitos uuid[];
  v_corte_instante timestamptz := p_data_inicio::timestamp at time zone 'America/Sao_Paulo';
  v_numero_base integer;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_paciente_id::text, 240024));

  select * into v_escala
  from public.escalas_assistencia
  where id = p_escala_id
    and paciente_id = p_paciente_id
    and familia_id = v_familia_id
  for update;

  if not found then
    raise exception 'escala_nao_encontrada' using errcode = 'P0002';
  end if;
  if jsonb_typeof(p_ocorrencias) <> 'array'
    or jsonb_array_length(p_ocorrencias) < 1
    or jsonb_array_length(p_ocorrencias) > 800 then
    raise exception 'ocorrencias_invalidas' using errcode = 'P0001';
  end if;

  select coalesce(array_agg(e.id), '{}') into v_conflitos
  from public.escalas_assistencia e
  where e.paciente_id = p_paciente_id
    and e.familia_id = v_familia_id
    and e.status = 'ativa'
    and e.id <> p_escala_id
    and daterange(e.data_inicio, coalesce(e.data_fim + 1, 'infinity'::date), '[)')
        && daterange(p_data_inicio, coalesce(p_data_fim + 1, 'infinity'::date), '[)');

  if exists (
    select 1
    from public.plantoes p
    join public.espacos_escala e on e.id = p.espaco_escala_id
    where (e.escala_id = p_escala_id or e.escala_id = any(v_conflitos))
      and e.inicio >= v_corte_instante
      and p.deletado_em is null
      and p.status in ('agendado', 'em_andamento')
  ) then
    raise exception 'escala_com_profissionais' using errcode = 'P0001';
  end if;

  update public.plantoes p
  set status = 'cancelado'
  from public.espacos_escala e
  where p.espaco_escala_id = e.id
    and (e.escala_id = p_escala_id or e.escala_id = any(v_conflitos))
    and e.inicio >= v_corte_instante
    and p.deletado_em is null
    and p.status in ('vago', 'convite_enviado', 'interesse_manifestado', 'em_negociacao');

  delete from public.itens_disponibilidade_escala item
  using public.espacos_escala e
  where item.espaco_id = e.id
    and (e.escala_id = p_escala_id or e.escala_id = any(v_conflitos))
    and e.inicio >= v_corte_instante;

  delete from public.espacos_escala e
  where (e.escala_id = p_escala_id or e.escala_id = any(v_conflitos))
    and e.inicio >= v_corte_instante;

  update public.escala_participantes
  set status = 'encerrado', fim_vigencia = greatest(inicio_vigencia, p_data_inicio - 1)
  where escala_id = any(v_conflitos) and status = 'ativo';

  update public.escalas_assistencia e
  set status = 'encerrada',
      data_fim = case
        when p_data_inicio > e.data_inicio
          then least(coalesce(e.data_fim, p_data_inicio - 1), p_data_inicio - 1)
        else e.data_inicio
      end
  where e.id = any(v_conflitos);

  update public.escala_participantes
  set status = 'encerrado', fim_vigencia = greatest(inicio_vigencia, p_data_inicio - 1)
  where escala_id = p_escala_id and status = 'ativo';

  update public.escalas_assistencia
  set data_inicio = p_data_inicio,
      data_fim = p_data_fim,
      configuracao = coalesce(p_configuracao, '{}'::jsonb),
      status = 'ativa'
  where id = p_escala_id;

  select coalesce(max(numero_ocorrencia), 0) into v_numero_base
  from public.espacos_escala where escala_id = p_escala_id;

  insert into public.espacos_escala (
    escala_id, familia_id, paciente_id, numero_ocorrencia, inicio, fim, tipo_turno,
    status, valor_estimado
  )
  select
    p_escala_id, v_familia_id, p_paciente_id,
    v_numero_base + row_number() over (order by ocorrencia.inicio, ocorrencia.tipo_turno),
    ocorrencia.inicio, ocorrencia.fim, ocorrencia.tipo_turno,
    coalesce(ocorrencia.status, 'vago'), ocorrencia.valor_estimado
  from jsonb_to_recordset(p_ocorrencias) as ocorrencia(
    numero integer, inicio timestamptz, fim timestamptz, tipo_turno varchar,
    status varchar, valor_estimado numeric
  );

  return p_escala_id;
end;
$$;

create or replace function public.excluir_escala_assistencia(
  p_escala_id uuid,
  p_paciente_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_familia_id uuid := auth.uid();
  v_escala public.escalas_assistencia%rowtype;
begin
  select * into v_escala
  from public.escalas_assistencia
  where id = p_escala_id
    and paciente_id = p_paciente_id
    and familia_id = v_familia_id
  for update;

  if not found then
    raise exception 'escala_nao_encontrada' using errcode = 'P0002';
  end if;
  if v_escala.status = 'ativa' then
    raise exception 'escala_ativa_nao_excluivel' using errcode = 'P0001';
  end if;
  if exists (
    select 1
    from public.plantoes p
    join public.espacos_escala e on e.id = p.espaco_escala_id
    where e.escala_id = v_escala.id
      and p.deletado_em is null
      and p.status in ('agendado', 'em_andamento')
  ) then
    raise exception 'escala_com_profissionais' using errcode = 'P0001';
  end if;

  delete from public.escalas_assistencia where id = v_escala.id;
  return v_escala.id;
end;
$$;

revoke all on function public.ativar_escala_assistencia(
  uuid, uuid, date, date, jsonb, jsonb
) from public, anon;
grant execute on function public.ativar_escala_assistencia(
  uuid, uuid, date, date, jsonb, jsonb
) to authenticated, service_role;

revoke all on function public.excluir_escala_assistencia(uuid, uuid) from public, anon;
grant execute on function public.excluir_escala_assistencia(uuid, uuid)
to authenticated, service_role;
