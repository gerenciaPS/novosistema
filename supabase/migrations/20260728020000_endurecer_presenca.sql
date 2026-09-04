-- Modulo 06: presenca autenticada, Storage proprio e aprovacao excepcional atomica.

drop policy if exists checkins_proprios_select on storage.objects;
create policy checkins_proprios_select on storage.objects for select to authenticated
using (bucket_id = 'checkins' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists checkins_proprios_insert on storage.objects;
create policy checkins_proprios_insert on storage.objects for insert to authenticated
with check (bucket_id = 'checkins' and (storage.foldername(name))[1] = auth.uid()::text);

create or replace function public.efetivar_meu_checkin_presenca(
  p_plantao_id uuid, p_tipo varchar, p_foto_url text, p_latitude numeric,
  p_longitude numeric, p_distancia_metros numeric, p_precisao_metros numeric,
  p_dispositivo_info jsonb
)
returns setof public.eventos_presenca
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_profissional_id uuid := auth.uid(); v_familia_id uuid;
begin
  if v_profissional_id is null or p_tipo <> 'checkin'
    or p_foto_url not like v_profissional_id::text || '/' || p_plantao_id::text || '/%' then
    raise exception 'checkin_nao_autorizado' using errcode = '42501';
  end if;
  select familia_id into v_familia_id from public.plantoes
  where id = p_plantao_id and profissional_id = v_profissional_id and deletado_em is null;
  if not found then raise exception 'plantao_nao_encontrado' using errcode = 'P0002'; end if;
  return query select * from public.efetivar_checkin_presenca(
    p_plantao_id, v_profissional_id, p_tipo, p_foto_url, p_latitude, p_longitude,
    p_distancia_metros, p_precisao_metros, p_dispositivo_info, null, null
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
declare v_profissional_id uuid := auth.uid(); v_familia_id uuid;
begin
  if v_profissional_id is null or p_tipo <> 'checkout'
    or p_foto_url not like v_profissional_id::text || '/' || p_plantao_id::text || '/%' then
    raise exception 'checkout_nao_autorizado' using errcode = '42501';
  end if;
  select familia_id into v_familia_id from public.plantoes
  where id = p_plantao_id and profissional_id = v_profissional_id and deletado_em is null;
  if not found then raise exception 'plantao_nao_encontrado' using errcode = 'P0002'; end if;
  return query select * from public.efetivar_checkout_presenca(
    p_plantao_id, v_profissional_id, p_tipo, p_foto_url, p_latitude, p_longitude,
    p_distancia_metros, p_precisao_metros, p_dispositivo_info, p_assinatura_hash,
    p_finalizado_em, null, null
  );
  insert into public.notificacoes (usuario_id, plantao_id, tipo, titulo, mensagem)
  values (v_familia_id, p_plantao_id, 'checkout_realizado', 'Plantao finalizado',
    'O profissional registrou o check-out e finalizou o prontuario minimo.');
end;
$$;

create or replace function public.registrar_auxiliar_presenca(
  p_plantao_id uuid, p_acao varchar default null, p_detalhes jsonb default '{}'::jsonb,
  p_destinatario_id uuid default null, p_tipo_notificacao varchar default null,
  p_titulo varchar default null, p_mensagem text default null
)
returns void
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_actor uuid := auth.uid(); v_plantao public.plantoes%rowtype;
begin
  select * into v_plantao from public.plantoes where id = p_plantao_id and deletado_em is null;
  if v_actor is null or not found
    or v_actor not in (v_plantao.familia_id, v_plantao.profissional_id) then
    raise exception 'presenca_nao_autorizada' using errcode = '42501';
  end if;
  if p_acao is not null then
    if p_acao not in ('excecao_solicitada', 'excecao_recusada', 'prontuario_atualizado') then
      raise exception 'acao_auditoria_invalida' using errcode = '22023';
    end if;
    insert into public.auditoria_presenca (plantao_id, usuario_id, acao, detalhes)
    values (p_plantao_id, v_actor, p_acao, coalesce(p_detalhes, '{}'::jsonb));
  end if;
  if p_tipo_notificacao is not null then
    if p_destinatario_id not in (v_plantao.familia_id, v_plantao.profissional_id)
      or p_tipo_notificacao not in (
        'presenca_excepcional_solicitada', 'presenca_excepcional_recusada'
      ) then
      raise exception 'notificacao_presenca_invalida' using errcode = '22023';
    end if;
    insert into public.notificacoes (usuario_id, plantao_id, tipo, titulo, mensagem)
    values (p_destinatario_id, p_plantao_id, p_tipo_notificacao, p_titulo, p_mensagem);
  end if;
end;
$$;

create or replace function public.responder_minha_solicitacao_presenca(
  p_solicitacao_id uuid, p_aprovar boolean, p_respondido_em timestamptz
)
returns setof public.solicitacoes_checkin_excepcional
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_familia_id uuid := auth.uid();
  v_solicitacao public.solicitacoes_checkin_excepcional%rowtype;
  v_plantao public.plantoes%rowtype;
begin
  select * into v_solicitacao from public.solicitacoes_checkin_excepcional
  where id = p_solicitacao_id and status = 'pendente' for update;
  if not found then raise exception 'solicitacao_nao_encontrada' using errcode = 'P0002'; end if;
  select * into v_plantao from public.plantoes
  where id = v_solicitacao.plantao_id and familia_id = v_familia_id and deletado_em is null
  for update;
  if not found then raise exception 'solicitacao_nao_encontrada' using errcode = 'P0002'; end if;

  if p_aprovar then
    if v_solicitacao.tipo = 'checkin' then
      perform public.efetivar_checkin_presenca(
        v_plantao.id, v_solicitacao.profissional_id, 'checkin_excepcional',
        v_solicitacao.foto_url, v_solicitacao.latitude, v_solicitacao.longitude,
        v_solicitacao.distancia_metros, v_solicitacao.precisao_metros,
        v_solicitacao.dispositivo_info, v_familia_id, v_solicitacao.motivo
      );
    else
      if v_solicitacao.assinatura_hash is null then
        raise exception 'assinatura_checkout_ausente' using errcode = 'P0001';
      end if;
      perform public.efetivar_checkout_presenca(
        v_plantao.id, v_solicitacao.profissional_id, 'checkout_excepcional',
        v_solicitacao.foto_url, v_solicitacao.latitude, v_solicitacao.longitude,
        v_solicitacao.distancia_metros, v_solicitacao.precisao_metros,
        v_solicitacao.dispositivo_info, v_solicitacao.assinatura_hash, p_respondido_em,
        v_familia_id, v_solicitacao.motivo
      );
    end if;
  end if;

  update public.solicitacoes_checkin_excepcional
  set status = case when p_aprovar then 'aprovada' else 'recusada' end,
    respondido_em = p_respondido_em, respondido_por = v_familia_id
  where id = p_solicitacao_id returning * into v_solicitacao;
  insert into public.auditoria_presenca (plantao_id, usuario_id, acao, detalhes)
  values (v_plantao.id, v_familia_id,
    case when p_aprovar then 'excecao_aprovada' else 'excecao_recusada' end,
    jsonb_build_object('tipo', v_solicitacao.tipo));
  insert into public.notificacoes (usuario_id, plantao_id, tipo, titulo, mensagem)
  values (v_solicitacao.profissional_id, v_plantao.id,
    case when p_aprovar then 'presenca_excepcional_aprovada' else 'presenca_excepcional_recusada' end,
    case when p_aprovar then 'Solicitacao aprovada' else 'Solicitacao recusada' end,
    case when p_aprovar then 'A familia aprovou o registro excepcional.'
      else 'A familia recusou o registro excepcional.' end);
  return next v_solicitacao;
end;
$$;

revoke all on function public.efetivar_meu_checkin_presenca(
  uuid, varchar, text, numeric, numeric, numeric, numeric, jsonb
) from public, anon;
revoke all on function public.efetivar_meu_checkout_presenca(
  uuid, varchar, text, numeric, numeric, numeric, numeric, jsonb, text, timestamptz
) from public, anon;
revoke all on function public.registrar_auxiliar_presenca(
  uuid, varchar, jsonb, uuid, varchar, varchar, text
) from public, anon;
revoke all on function public.responder_minha_solicitacao_presenca(uuid, boolean, timestamptz)
  from public, anon;
grant execute on function public.efetivar_meu_checkin_presenca(
  uuid, varchar, text, numeric, numeric, numeric, numeric, jsonb
) to authenticated;
grant execute on function public.efetivar_meu_checkout_presenca(
  uuid, varchar, text, numeric, numeric, numeric, numeric, jsonb, text, timestamptz
) to authenticated;
grant execute on function public.registrar_auxiliar_presenca(
  uuid, varchar, jsonb, uuid, varchar, varchar, text
) to authenticated;
grant execute on function public.responder_minha_solicitacao_presenca(uuid, boolean, timestamptz)
  to authenticated;
