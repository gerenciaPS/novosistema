-- Modulo 06: replica no banco as validacoes criticas de raio, janela e foto.

create or replace function public.distancia_presenca_metros(
  p_latitude_origem numeric,
  p_longitude_origem numeric,
  p_latitude_destino numeric,
  p_longitude_destino numeric
)
returns numeric
language sql
immutable
set search_path = ''
as $$
  select (
    2 * 6371000 * asin(sqrt(least(1, greatest(0,
      power(sin(radians((p_latitude_destino - p_latitude_origem)::double precision) / 2), 2)
      + cos(radians(p_latitude_origem::double precision))
        * cos(radians(p_latitude_destino::double precision))
        * power(sin(radians((p_longitude_destino - p_longitude_origem)::double precision) / 2), 2)
    ))))
  )::numeric;
$$;

revoke all on function public.distancia_presenca_metros(numeric, numeric, numeric, numeric)
  from public, anon, authenticated;

create or replace function public.efetivar_meu_checkin_presenca(
  p_plantao_id uuid, p_tipo varchar, p_foto_url text, p_latitude numeric,
  p_longitude numeric, p_distancia_metros numeric, p_precisao_metros numeric,
  p_dispositivo_info jsonb
)
returns setof public.eventos_presenca
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_profissional_id uuid := auth.uid();
  v_familia_id uuid;
  v_inicio timestamptz;
  v_latitude numeric;
  v_longitude numeric;
  v_distancia numeric;
begin
  if v_profissional_id is null or p_tipo <> 'checkin'
    or p_foto_url not like v_profissional_id::text || '/' || p_plantao_id::text || '/checkin/%'
  then
    raise exception 'checkin_nao_autorizado' using errcode = '42501';
  end if;
  select pl.familia_id, pl.inicio, pa.latitude, pa.longitude
  into v_familia_id, v_inicio, v_latitude, v_longitude
  from public.plantoes pl join public.pacientes pa on pa.id = pl.paciente_id
  where pl.id = p_plantao_id and pl.profissional_id = v_profissional_id
    and pl.status = 'agendado' and pl.deletado_em is null;
  if not found then raise exception 'plantao_nao_encontrado' using errcode = 'P0002'; end if;
  if current_timestamp not between v_inicio - interval '15 minutes'
    and v_inicio + interval '30 minutes'
  then
    raise exception 'checkin_fora_janela' using errcode = 'P0001';
  end if;
  if not exists (
    select 1 from storage.objects where bucket_id = 'checkins' and name = p_foto_url
  ) then
    raise exception 'foto_checkin_ausente' using errcode = 'P0001';
  end if;
  v_distancia := public.distancia_presenca_metros(
    p_latitude, p_longitude, v_latitude, v_longitude
  );
  if v_distancia > 100 or abs(v_distancia - p_distancia_metros) > 1 then
    raise exception 'checkin_fora_raio' using errcode = 'P0001';
  end if;
  return query select * from public.efetivar_checkin_presenca(
    p_plantao_id, v_profissional_id, p_tipo, p_foto_url, p_latitude, p_longitude,
    round(v_distancia, 2), p_precisao_metros, p_dispositivo_info, null, null
  );
  insert into public.notificacoes (usuario_id, plantao_id, tipo, titulo, mensagem)
  values (v_familia_id, p_plantao_id, 'checkin_realizado', 'Check-in realizado',
    'O profissional registrou a chegada e o plantao esta em andamento.');
end;
$$;

create or replace function public.efetivar_meu_checkout_presenca(
  p_plantao_id uuid, p_tipo varchar, p_foto_url text, p_latitude numeric,
  p_longitude numeric, p_distancia_metros numeric, p_precisao_metros numeric,
  p_dispositivo_info jsonb, p_assinatura_hash text, p_finalizado_em timestamptz
)
returns setof public.eventos_presenca
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_profissional_id uuid := auth.uid();
  v_familia_id uuid;
  v_fim timestamptz;
  v_latitude numeric;
  v_longitude numeric;
  v_distancia numeric;
begin
  if v_profissional_id is null or p_tipo <> 'checkout' or p_assinatura_hash is null
    or p_foto_url not like v_profissional_id::text || '/' || p_plantao_id::text || '/checkout/%'
  then
    raise exception 'checkout_nao_autorizado' using errcode = '42501';
  end if;
  select pl.familia_id, pl.fim, pa.latitude, pa.longitude
  into v_familia_id, v_fim, v_latitude, v_longitude
  from public.plantoes pl join public.pacientes pa on pa.id = pl.paciente_id
  where pl.id = p_plantao_id and pl.profissional_id = v_profissional_id
    and pl.status = 'em_andamento' and pl.deletado_em is null;
  if not found then raise exception 'plantao_nao_encontrado' using errcode = 'P0002'; end if;
  if current_timestamp not between v_fim - interval '15 minutes'
    and v_fim + interval '30 minutes'
  then
    raise exception 'checkout_fora_janela' using errcode = 'P0001';
  end if;
  if not exists (
    select 1 from storage.objects where bucket_id = 'checkins' and name = p_foto_url
  ) then
    raise exception 'foto_checkout_ausente' using errcode = 'P0001';
  end if;
  v_distancia := public.distancia_presenca_metros(
    p_latitude, p_longitude, v_latitude, v_longitude
  );
  if v_distancia > 100 or abs(v_distancia - p_distancia_metros) > 1 then
    raise exception 'checkout_fora_raio' using errcode = 'P0001';
  end if;
  return query select * from public.efetivar_checkout_presenca(
    p_plantao_id, v_profissional_id, p_tipo, p_foto_url, p_latitude, p_longitude,
    round(v_distancia, 2), p_precisao_metros, p_dispositivo_info, p_assinatura_hash,
    p_finalizado_em, null, null
  );
  insert into public.notificacoes (usuario_id, plantao_id, tipo, titulo, mensagem)
  values (v_familia_id, p_plantao_id, 'checkout_realizado', 'Plantao finalizado',
    'O profissional registrou o check-out e finalizou o prontuario minimo.');
end;
$$;

create or replace function public.criar_minha_solicitacao_presenca(
  p_plantao_id uuid, p_tipo varchar, p_motivo text, p_foto_url text,
  p_latitude numeric, p_longitude numeric, p_distancia_metros numeric,
  p_precisao_metros numeric, p_dispositivo_info jsonb, p_assinatura_hash text
)
returns setof public.solicitacoes_checkin_excepcional
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_profissional_id uuid := auth.uid();
  v_familia_id uuid;
  v_status varchar;
  v_inicio timestamptz;
  v_fim timestamptz;
  v_latitude numeric;
  v_longitude numeric;
  v_distancia numeric;
  v_solicitacao public.solicitacoes_checkin_excepcional%rowtype;
begin
  select pl.familia_id, pl.status, pl.inicio, pl.fim, pa.latitude, pa.longitude
  into v_familia_id, v_status, v_inicio, v_fim, v_latitude, v_longitude
  from public.plantoes pl join public.pacientes pa on pa.id = pl.paciente_id
  where pl.id = p_plantao_id and pl.profissional_id = v_profissional_id
    and pl.deletado_em is null for update of pl;
  if v_profissional_id is null or not found then
    raise exception 'plantao_nao_encontrado' using errcode = 'P0002';
  end if;
  if p_tipo not in ('checkin', 'checkout')
    or p_foto_url not like v_profissional_id::text || '/' || p_plantao_id::text || '/' || p_tipo || '/%'
    or (p_tipo = 'checkout' and p_assinatura_hash is null)
  then
    raise exception 'solicitacao_nao_autorizada' using errcode = '42501';
  end if;
  if (p_tipo = 'checkin' and (
      v_status <> 'agendado' or current_timestamp between
        v_inicio - interval '15 minutes' and v_inicio + interval '30 minutes'
    )) or (p_tipo = 'checkout' and (
      v_status <> 'em_andamento' or current_timestamp between
        v_fim - interval '15 minutes' and v_fim + interval '30 minutes'
    ))
  then
    raise exception 'solicitacao_presenca_invalida' using errcode = 'P0001';
  end if;
  if not exists (
    select 1 from storage.objects where bucket_id = 'checkins' and name = p_foto_url
  ) then
    raise exception 'foto_presenca_ausente' using errcode = 'P0001';
  end if;
  v_distancia := public.distancia_presenca_metros(
    p_latitude, p_longitude, v_latitude, v_longitude
  );
  if v_distancia > 100 or abs(v_distancia - p_distancia_metros) > 1 then
    raise exception 'presenca_fora_raio' using errcode = 'P0001';
  end if;
  insert into public.solicitacoes_checkin_excepcional (
    plantao_id, profissional_id, tipo, motivo, foto_url, latitude, longitude,
    distancia_metros, precisao_metros, dispositivo_info, assinatura_hash
  ) values (
    p_plantao_id, v_profissional_id, p_tipo, p_motivo, p_foto_url, p_latitude,
    p_longitude, round(v_distancia, 2), p_precisao_metros,
    coalesce(p_dispositivo_info, '{}'::jsonb), p_assinatura_hash
  ) returning * into v_solicitacao;
  insert into public.auditoria_presenca (plantao_id, usuario_id, acao, detalhes)
  values (p_plantao_id, v_profissional_id, 'excecao_solicitada',
    jsonb_build_object('tipo', p_tipo, 'distanciaMetros', round(v_distancia, 2)));
  insert into public.notificacoes (usuario_id, plantao_id, tipo, titulo, mensagem)
  values (v_familia_id, p_plantao_id, 'presenca_excepcional_solicitada',
    case when p_tipo = 'checkin' then 'Solicitacao de check-in excepcional'
      else 'Solicitacao de check-out excepcional' end,
    'O profissional aguarda sua aprovacao para registrar a presenca fora da janela.');
  return next v_solicitacao;
end;
$$;

revoke all on function public.criar_minha_solicitacao_presenca(
  uuid, varchar, text, text, numeric, numeric, numeric, numeric, jsonb, text
) from public, anon;
grant execute on function public.criar_minha_solicitacao_presenca(
  uuid, varchar, text, text, numeric, numeric, numeric, numeric, jsonb, text
) to authenticated;

revoke insert, update on public.solicitacoes_checkin_excepcional from authenticated;
