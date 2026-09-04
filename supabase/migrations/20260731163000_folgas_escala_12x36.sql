-- Distingue folga recorrente de plantao vago ou desativado manualmente.

alter table public.espacos_escala
  drop constraint if exists espacos_escala_status_check;

alter table public.espacos_escala
  add constraint espacos_escala_status_check check (
    status in ('vago', 'familiar', 'desativado', 'folga_escala')
  );

create or replace function public.criar_escala_assistencia(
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
  v_escala_id uuid;
  v_quantidade integer;
begin
  if v_familia_id is null or not exists (
    select 1 from public.usuarios
    where id = v_familia_id and tipo = 'familia' and perfil_completo and deletado_em is null
  ) then
    raise exception 'familia_nao_autorizada' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.pacientes
    where id = p_paciente_id and familia_id = v_familia_id and deletado_em is null
  ) then
    raise exception 'paciente_nao_encontrado' using errcode = 'P0002';
  end if;
  if jsonb_typeof(p_ocorrencias) <> 'array' then
    raise exception 'ocorrencias_invalidas' using errcode = 'P0001';
  end if;
  v_quantidade := jsonb_array_length(p_ocorrencias);
  if v_quantidade < 1 or v_quantidade > 800 then
    raise exception 'quantidade_ocorrencias_invalida' using errcode = 'P0001';
  end if;

  insert into public.escalas_assistencia (
    familia_id, paciente_id, nome, tipo, data_inicio, data_fim, configuracao
  ) values (
    v_familia_id, p_paciente_id, p_nome, p_tipo, p_data_inicio, p_data_fim,
    coalesce(p_configuracao, '{}'::jsonb)
  ) returning id into v_escala_id;

  insert into public.espacos_escala (
    escala_id, familia_id, paciente_id, numero_ocorrencia, inicio, fim, tipo_turno,
    status, valor_estimado
  )
  select
    v_escala_id,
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

  return v_escala_id;
end;
$$;

create or replace function public.atualizar_espaco_escala(
  p_espaco_id uuid,
  p_acao varchar,
  p_texto text default null
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_familia_id uuid := auth.uid();
  v_espaco public.espacos_escala%rowtype;
begin
  select * into v_espaco from public.espacos_escala
  where id = p_espaco_id for update;
  if not found or v_espaco.familia_id <> v_familia_id then
    raise exception 'espaco_nao_encontrado' using errcode = 'P0002';
  end if;
  if v_espaco.status = 'folga_escala' then
    raise exception 'folga_escala_imutavel' using errcode = 'P0001';
  end if;

  if p_acao = 'observacao' then
    update public.espacos_escala set observacao = coalesce(p_texto, '') where id = p_espaco_id;
  elsif p_acao = 'remover_familiar' then
    if v_espaco.status <> 'familiar' then
      raise exception 'espaco_nao_familiar' using errcode = 'P0001';
    end if;
    update public.espacos_escala set
      status = 'vago', familiar_nome = null, familiar_vinculo = null,
      familiar_telefone = null
    where id = p_espaco_id;
  elsif p_acao = 'desativar' then
    if length(trim(coalesce(p_texto, ''))) < 3 then
      raise exception 'motivo_desativacao_obrigatorio' using errcode = 'P0001';
    end if;
    if exists (
      select 1 from public.plantoes
      where espaco_escala_id = p_espaco_id and deletado_em is null
        and status not in ('cancelado', 'recusado', 'expirado', 'sem_acordo')
    ) then
      raise exception 'espaco_com_profissional' using errcode = 'P0001';
    end if;
    update public.espacos_escala set
      status = 'desativado', motivo_desativacao = p_texto,
      familiar_nome = null, familiar_vinculo = null, familiar_telefone = null
    where id = p_espaco_id;
  elsif p_acao = 'reativar' then
    if v_espaco.status <> 'desativado' then
      raise exception 'espaco_nao_desativado' using errcode = 'P0001';
    end if;
    update public.espacos_escala set status = 'vago', motivo_desativacao = null
    where id = p_espaco_id;
  else
    raise exception 'acao_espaco_invalida' using errcode = 'P0001';
  end if;
  return p_espaco_id;
end;
$$;
