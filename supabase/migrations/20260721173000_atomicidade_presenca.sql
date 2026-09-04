-- Modulo 06: torna inseparaveis as transicoes de presenca, prontuario e plantao.

create unique index eventos_presenca_checkin_unico_idx
on public.eventos_presenca (plantao_id)
where tipo in ('checkin', 'checkin_excepcional');

create unique index eventos_presenca_checkout_unico_idx
on public.eventos_presenca (plantao_id)
where tipo in ('checkout', 'checkout_excepcional');

create or replace function public.efetivar_checkin_presenca(
  p_plantao_id uuid,
  p_profissional_id uuid,
  p_tipo varchar,
  p_foto_url text,
  p_latitude numeric,
  p_longitude numeric,
  p_distancia_metros numeric,
  p_precisao_metros numeric,
  p_dispositivo_info jsonb,
  p_aprovado_por_familia_id uuid default null,
  p_motivo_excepcional text default null
)
returns setof public.eventos_presenca
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_plantao public.plantoes%rowtype;
  v_evento public.eventos_presenca%rowtype;
begin
  select * into v_plantao
  from public.plantoes
  where id = p_plantao_id
    and profissional_id = p_profissional_id
    and status = 'agendado'
    and deletado_em is null
  for update;

  if not found then
    raise exception 'transicao de check-in invalida' using errcode = 'P0001';
  end if;

  if p_tipo not in ('checkin', 'checkin_excepcional') then
    raise exception 'tipo de check-in invalido' using errcode = '22023';
  end if;

  insert into public.eventos_presenca (
    plantao_id, profissional_id, tipo, foto_url, latitude, longitude,
    distancia_metros, precisao_metros, dispositivo_info,
    aprovado_por_familia_id, motivo_excepcional
  ) values (
    p_plantao_id, p_profissional_id, p_tipo, p_foto_url, p_latitude, p_longitude,
    p_distancia_metros, p_precisao_metros, coalesce(p_dispositivo_info, '{}'::jsonb),
    p_aprovado_por_familia_id, p_motivo_excepcional
  ) returning * into v_evento;

  insert into public.prontuarios_minimos (plantao_id, paciente_id, profissional_id)
  values (p_plantao_id, v_plantao.paciente_id, p_profissional_id)
  on conflict (plantao_id) do nothing;

  update public.plantoes set status = 'em_andamento' where id = p_plantao_id;

  insert into public.auditoria_presenca (plantao_id, usuario_id, acao, detalhes)
  values (
    p_plantao_id,
    p_profissional_id,
    'checkin_registrado',
    jsonb_build_object(
      'excepcional', p_tipo = 'checkin_excepcional',
      'distanciaMetros', p_distancia_metros
    )
  );

  return next v_evento;
end;
$$;

create or replace function public.efetivar_checkout_presenca(
  p_plantao_id uuid,
  p_profissional_id uuid,
  p_tipo varchar,
  p_foto_url text,
  p_latitude numeric,
  p_longitude numeric,
  p_distancia_metros numeric,
  p_precisao_metros numeric,
  p_dispositivo_info jsonb,
  p_assinatura_hash text,
  p_finalizado_em timestamptz,
  p_aprovado_por_familia_id uuid default null,
  p_motivo_excepcional text default null
)
returns setof public.eventos_presenca
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_plantao public.plantoes%rowtype;
  v_prontuario public.prontuarios_minimos%rowtype;
  v_evento public.eventos_presenca%rowtype;
begin
  select * into v_plantao
  from public.plantoes
  where id = p_plantao_id
    and profissional_id = p_profissional_id
    and status = 'em_andamento'
    and deletado_em is null
  for update;

  if not found then
    raise exception 'transicao de check-out invalida' using errcode = 'P0001';
  end if;

  select * into v_prontuario
  from public.prontuarios_minimos
  where plantao_id = p_plantao_id and status = 'rascunho'
  for update;

  if not found
    or char_length(trim(v_prontuario.descricao_cuidado)) < 10
    or not v_prontuario.tarefas_executadas
  then
    raise exception 'prontuario minimo pendente' using errcode = 'P0001';
  end if;

  if p_tipo not in ('checkout', 'checkout_excepcional') then
    raise exception 'tipo de check-out invalido' using errcode = '22023';
  end if;

  insert into public.eventos_presenca (
    plantao_id, profissional_id, tipo, foto_url, latitude, longitude,
    distancia_metros, precisao_metros, dispositivo_info,
    aprovado_por_familia_id, motivo_excepcional
  ) values (
    p_plantao_id, p_profissional_id, p_tipo, p_foto_url, p_latitude, p_longitude,
    p_distancia_metros, p_precisao_metros, coalesce(p_dispositivo_info, '{}'::jsonb),
    p_aprovado_por_familia_id, p_motivo_excepcional
  ) returning * into v_evento;

  update public.prontuarios_minimos set
    status = 'finalizado',
    assinatura_hash = p_assinatura_hash,
    finalizado_em = p_finalizado_em
  where id = v_prontuario.id;

  update public.plantoes set status = 'finalizado' where id = p_plantao_id;

  insert into public.auditoria_presenca (plantao_id, usuario_id, acao, detalhes)
  values
    (
      p_plantao_id,
      p_profissional_id,
      'checkout_registrado',
      jsonb_build_object(
        'excepcional', p_tipo = 'checkout_excepcional',
        'distanciaMetros', p_distancia_metros
      )
    ),
    (p_plantao_id, p_profissional_id, 'prontuario_finalizado', '{}'::jsonb);

  return next v_evento;
end;
$$;

revoke all on function public.efetivar_checkin_presenca(
  uuid, uuid, varchar, text, numeric, numeric, numeric, numeric, jsonb, uuid, text
) from public, anon, authenticated;
revoke all on function public.efetivar_checkout_presenca(
  uuid, uuid, varchar, text, numeric, numeric, numeric, numeric, jsonb, text,
  timestamptz, uuid, text
) from public, anon, authenticated;

grant execute on function public.efetivar_checkin_presenca(
  uuid, uuid, varchar, text, numeric, numeric, numeric, numeric, jsonb, uuid, text
) to service_role;
grant execute on function public.efetivar_checkout_presenca(
  uuid, uuid, varchar, text, numeric, numeric, numeric, numeric, jsonb, text,
  timestamptz, uuid, text
) to service_role;
