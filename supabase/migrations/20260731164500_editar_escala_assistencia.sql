-- Permite alterar a recorrencia inteira, mas nunca substituir silenciosamente contratos ativos.

create function public.editar_escala_assistencia(
  p_escala_id uuid,
  p_paciente_id uuid,
  p_nome varchar,
  p_tipo varchar,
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
  v_quantidade integer;
begin
  if not exists (
    select 1 from public.escalas_assistencia
    where id = p_escala_id
      and paciente_id = p_paciente_id
      and familia_id = v_familia_id
    for update
  ) then
    raise exception 'escala_nao_encontrada' using errcode = 'P0002';
  end if;
  if jsonb_typeof(p_ocorrencias) <> 'array' then
    raise exception 'ocorrencias_invalidas' using errcode = 'P0001';
  end if;
  v_quantidade := jsonb_array_length(p_ocorrencias);
  if v_quantidade < 1 or v_quantidade > 800 then
    raise exception 'quantidade_ocorrencias_invalida' using errcode = 'P0001';
  end if;
  if exists (
    select 1
    from public.plantoes p
    join public.espacos_escala e on e.id = p.espaco_escala_id
    where e.escala_id = p_escala_id
      and p.deletado_em is null
      and p.status not in ('cancelado', 'recusado', 'expirado', 'sem_acordo')
  ) then
    raise exception 'escala_com_profissionais' using errcode = 'P0001';
  end if;

  delete from public.espacos_escala where escala_id = p_escala_id;

  update public.escalas_assistencia set
    nome = p_nome,
    tipo = p_tipo,
    data_inicio = p_data_inicio,
    data_fim = p_data_fim,
    configuracao = coalesce(p_configuracao, '{}'::jsonb),
    status = 'ativa'
  where id = p_escala_id;

  insert into public.espacos_escala (
    escala_id, familia_id, paciente_id, numero_ocorrencia, inicio, fim, tipo_turno,
    status, valor_estimado
  )
  select
    p_escala_id,
    v_familia_id,
    p_paciente_id,
    ocorrencia.numero,
    ocorrencia.inicio,
    ocorrencia.fim,
    ocorrencia.tipo_turno,
    coalesce(ocorrencia.status, 'vago'),
    ocorrencia.valor_estimado
  from jsonb_to_recordset(p_ocorrencias) as ocorrencia(
    numero integer,
    inicio timestamptz,
    fim timestamptz,
    tipo_turno varchar,
    status varchar,
    valor_estimado numeric
  );

  return p_escala_id;
end;
$$;

revoke all on function public.editar_escala_assistencia(
  uuid, uuid, varchar, varchar, date, date, jsonb, jsonb
) from public;

grant execute on function public.editar_escala_assistencia(
  uuid, uuid, varchar, varchar, date, date, jsonb, jsonb
) to authenticated;
