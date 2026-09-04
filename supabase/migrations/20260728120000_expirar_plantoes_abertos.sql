-- Modulo 05: expira convites e demandas que chegaram ao inicio sem confirmacao.

alter table public.notificacoes drop constraint if exists notificacoes_tipo_check;
alter table public.notificacoes add constraint notificacoes_tipo_check check (tipo in (
  'convite_enviado', 'interesse_manifestado', 'familia_selecionou', 'convite_aceito',
  'convite_recusado', 'checkin_realizado', 'checkout_realizado',
  'presenca_excepcional_solicitada', 'presenca_excepcional_aprovada',
  'presenca_excepcional_recusada', 'plantao_iniciando', 'plantao_finalizado',
  'intercorrencia_registrada', 'pagamento_confirmado', 'avaliacao_recebida',
  'estoque_critico', 'resumo_diario', 'lembrete_recompra', 'plantao_expirado'
));

create or replace function public.expirar_plantoes_abertos(p_agora timestamptz default now())
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_plantao record;
  v_usuario_id uuid;
  v_total integer := 0;
begin
  for v_plantao in
    select p.id, p.familia_id, p.profissional_id
    from public.plantoes p
    where p.deletado_em is null
      and p.inicio <= p_agora
      and p.status in ('vago', 'convite_enviado', 'interesse_manifestado', 'em_negociacao')
    for update skip locked
  loop
    update public.plantoes set status = 'expirado' where id = v_plantao.id;
    update public.convites_plantao
      set status = 'expirado', respondido_em = coalesce(respondido_em, p_agora)
      where plantao_id = v_plantao.id and status in ('enviado', 'visualizado');
    update public.interesses_plantao
      set status = 'cancelado', respondido_em = coalesce(respondido_em, p_agora)
      where plantao_id = v_plantao.id and status = 'manifestado';
    update public.negociacoes_plantao
      set status = 'sem_acordo'
      where plantao_id = v_plantao.id and status in ('proposta', 'contraproposta');

    for v_usuario_id in
      select v_plantao.familia_id
      union
      select v_plantao.profissional_id where v_plantao.profissional_id is not null
      union
      select i.profissional_id from public.interesses_plantao i where i.plantao_id = v_plantao.id
    loop
      insert into public.notificacoes (
        usuario_id, plantao_id, tipo, titulo, mensagem, origem_chave
      ) values (
        v_usuario_id,
        v_plantao.id,
        'plantao_expirado',
        'Plantao expirado',
        'O horario de inicio chegou sem confirmacao. O plantao foi encerrado automaticamente.',
        'plantao-expirado:' || v_plantao.id::text || ':' || v_usuario_id::text
      ) on conflict (origem_chave) do nothing;
    end loop;
    v_total := v_total + 1;
  end loop;
  return v_total;
end;
$$;

revoke all on function public.expirar_plantoes_abertos(timestamptz)
  from public, anon, authenticated;
grant execute on function public.expirar_plantoes_abertos(timestamptz) to service_role;
