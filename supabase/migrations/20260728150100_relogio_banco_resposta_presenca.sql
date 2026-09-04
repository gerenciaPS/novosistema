-- O horario de resposta deve vir do banco, nunca de um parametro controlado pelo cliente.

create or replace function public.responder_minha_solicitacao_presenca(
  p_solicitacao_id uuid, p_aprovar boolean, p_respondido_em timestamptz
)
returns setof public.solicitacoes_checkin_excepcional
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_familia_id uuid := auth.uid();
  v_solicitacao public.solicitacoes_checkin_excepcional%rowtype;
  v_plantao public.plantoes%rowtype;
  v_agora timestamptz := clock_timestamp();
begin
  -- Parametro legado mantido apenas para nao quebrar clientes da assinatura anterior.
  perform p_respondido_em;

  select * into v_solicitacao
  from public.solicitacoes_checkin_excepcional
  where id = p_solicitacao_id and status = 'pendente'
  for update;
  if not found then
    raise exception 'solicitacao_nao_encontrada' using errcode = 'P0002';
  end if;

  select * into v_plantao
  from public.plantoes
  where id = v_solicitacao.plantao_id
    and familia_id = v_familia_id
    and deletado_em is null
  for update;
  if not found then
    raise exception 'solicitacao_nao_encontrada' using errcode = 'P0002';
  end if;

  if v_agora >= v_solicitacao.expira_em then
    raise exception 'solicitacao_presenca_expirada' using errcode = 'P0001';
  end if;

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
        v_solicitacao.dispositivo_info, v_solicitacao.assinatura_hash, v_agora,
        v_familia_id, v_solicitacao.motivo
      );
    end if;
  end if;

  update public.solicitacoes_checkin_excepcional
  set status = case when p_aprovar then 'aprovada' else 'recusada' end,
      respondido_em = v_agora,
      respondido_por = v_familia_id
  where id = p_solicitacao_id
  returning * into v_solicitacao;

  insert into public.auditoria_presenca (plantao_id, usuario_id, acao, detalhes)
  values (
    v_plantao.id,
    v_familia_id,
    case when p_aprovar then 'excecao_aprovada' else 'excecao_recusada' end,
    jsonb_build_object('tipo', v_solicitacao.tipo)
  );
  insert into public.notificacoes (usuario_id, plantao_id, tipo, titulo, mensagem)
  values (
    v_solicitacao.profissional_id,
    v_plantao.id,
    case when p_aprovar then 'presenca_excepcional_aprovada'
      else 'presenca_excepcional_recusada' end,
    case when p_aprovar then 'Solicitacao aprovada' else 'Solicitacao recusada' end,
    case when p_aprovar then 'A familia aprovou o registro excepcional.'
      else 'A familia recusou o registro excepcional.' end
  );
  return next v_solicitacao;
end;
$$;

revoke all on function public.responder_minha_solicitacao_presenca(uuid, boolean, timestamptz)
  from public, anon;
grant execute on function public.responder_minha_solicitacao_presenca(uuid, boolean, timestamptz)
  to authenticated;
