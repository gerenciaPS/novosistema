-- Modulo 06: lembrete em 15 minutos e expiracao em 30 minutos para excecoes de presenca.

alter table public.solicitacoes_checkin_excepcional
  add column lembrete_em timestamptz,
  add column expira_em timestamptz,
  add column lembrete_enviado_em timestamptz;

update public.solicitacoes_checkin_excepcional
set lembrete_em = solicitado_em + interval '15 minutes',
    expira_em = solicitado_em + interval '30 minutes';

alter table public.solicitacoes_checkin_excepcional
  alter column lembrete_em set not null,
  alter column expira_em set not null,
  alter column lembrete_em set default (now() + interval '15 minutes'),
  alter column expira_em set default (now() + interval '30 minutes'),
  add constraint solicitacoes_presenca_prazos_validos check (
    lembrete_em > solicitado_em
    and expira_em > lembrete_em
  );

create index solicitacoes_presenca_prazo_idx
on public.solicitacoes_checkin_excepcional (expira_em, lembrete_em)
where status = 'pendente';

alter table public.auditoria_presenca drop constraint if exists auditoria_presenca_acao_check;
alter table public.auditoria_presenca add constraint auditoria_presenca_acao_check check (acao in (
  'checkin_registrado', 'checkout_registrado', 'excecao_solicitada',
  'excecao_aprovada', 'excecao_recusada', 'excecao_expirada', 'prontuario_atualizado',
  'prontuario_finalizado'
));

alter table public.notificacoes drop constraint if exists notificacoes_tipo_check;
alter table public.notificacoes add constraint notificacoes_tipo_check check (tipo in (
  'convite_enviado', 'interesse_manifestado', 'familia_selecionou', 'convite_aceito',
  'convite_recusado', 'checkin_realizado', 'checkout_realizado',
  'presenca_excepcional_solicitada', 'presenca_excepcional_aprovada',
  'presenca_excepcional_recusada', 'presenca_excepcional_lembrete',
  'presenca_excepcional_expirada', 'plantao_iniciando', 'plantao_finalizado',
  'intercorrencia_registrada', 'pagamento_confirmado', 'avaliacao_recebida',
  'estoque_critico', 'resumo_diario', 'lembrete_recompra', 'plantao_expirado',
  'reagendamento_solicitado', 'reagendamento_aceito', 'reagendamento_recusado',
  'recorrencia_solicitada', 'recorrencia_aceita', 'recorrencia_recusada'
));

create function public.validar_prazo_resposta_presenca()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if old.status = 'pendente'
    and new.status in ('aprovada', 'recusada')
    and new.respondido_em >= old.expira_em then
    raise exception 'solicitacao_presenca_expirada' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger solicitacoes_presenca_validar_prazo
before update of status on public.solicitacoes_checkin_excepcional
for each row execute function public.validar_prazo_resposta_presenca();

create function public.processar_prazos_solicitacoes_presenca(
  p_agora timestamptz default now(),
  p_solicitacao_id uuid default null
)
returns table(lembretes integer, expiradas integer)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_solicitacao record;
  v_lembretes integer := 0;
  v_expiradas integer := 0;
begin
  for v_solicitacao in
    select s.id, s.plantao_id, s.tipo, p.familia_id
    from public.solicitacoes_checkin_excepcional s
    join public.plantoes p on p.id = s.plantao_id
    where s.status = 'pendente'
      and s.lembrete_enviado_em is null
      and s.lembrete_em <= p_agora
      and s.expira_em > p_agora
      and (p_solicitacao_id is null or s.id = p_solicitacao_id)
    for update of s skip locked
  loop
    insert into public.notificacoes (
      usuario_id, plantao_id, tipo, titulo, mensagem, payload, origem_chave
    ) values (
      v_solicitacao.familia_id,
      v_solicitacao.plantao_id,
      'presenca_excepcional_lembrete',
      'Solicitacao excepcional aguardando resposta',
      'Uma solicitacao de presenca excepcional ainda aguarda sua resposta e expirara em breve.',
      jsonb_build_object('solicitacaoId', v_solicitacao.id, 'tipo', v_solicitacao.tipo),
      'presenca-excepcional-lembrete:' || v_solicitacao.id::text
    ) on conflict (origem_chave) do nothing;
    update public.solicitacoes_checkin_excepcional
    set lembrete_enviado_em = p_agora
    where id = v_solicitacao.id;
    v_lembretes := v_lembretes + 1;
  end loop;

  for v_solicitacao in
    select s.id, s.plantao_id, s.profissional_id, s.tipo
    from public.solicitacoes_checkin_excepcional s
    where s.status = 'pendente'
      and s.expira_em <= p_agora
      and (p_solicitacao_id is null or s.id = p_solicitacao_id)
    for update of s skip locked
  loop
    update public.solicitacoes_checkin_excepcional
    set status = 'expirada', respondido_em = p_agora
    where id = v_solicitacao.id;
    insert into public.auditoria_presenca (plantao_id, usuario_id, acao, detalhes)
    values (
      v_solicitacao.plantao_id,
      v_solicitacao.profissional_id,
      'excecao_expirada',
      jsonb_build_object('tipo', v_solicitacao.tipo, 'processadoEm', p_agora)
    );
    insert into public.notificacoes (
      usuario_id, plantao_id, tipo, titulo, mensagem, payload, origem_chave
    ) values (
      v_solicitacao.profissional_id,
      v_solicitacao.plantao_id,
      'presenca_excepcional_expirada',
      'Solicitacao excepcional expirada',
      'A familia nao respondeu dentro de 30 minutos. Envie uma nova solicitacao se ainda for necessario.',
      jsonb_build_object('solicitacaoId', v_solicitacao.id, 'tipo', v_solicitacao.tipo),
      'presenca-excepcional-expirada:' || v_solicitacao.id::text
    ) on conflict (origem_chave) do nothing;
    v_expiradas := v_expiradas + 1;
  end loop;

  return query select v_lembretes, v_expiradas;
end;
$$;

revoke all on function public.validar_prazo_resposta_presenca()
  from public, anon, authenticated;
revoke all on function public.processar_prazos_solicitacoes_presenca(timestamptz, uuid)
  from public, anon, authenticated;
grant execute on function public.processar_prazos_solicitacoes_presenca(timestamptz, uuid)
  to service_role;
