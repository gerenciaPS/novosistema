-- Modulo 11: lembrete opcional de recompra recorrente, sem compra automatica.

alter table public.materiais
  add column recompra_intervalo_dias smallint
    check (recompra_intervalo_dias between 1 and 365),
  add column proxima_recompra_em date,
  add constraint materiais_recompra_completa check (
    (recompra_intervalo_dias is null and proxima_recompra_em is null) or
    (recompra_intervalo_dias is not null and proxima_recompra_em is not null)
  );

create index materiais_recompra_pendente_idx
on public.materiais (proxima_recompra_em)
where deletado_em is null and recompra_intervalo_dias is not null;

alter table public.notificacoes drop constraint if exists notificacoes_tipo_check;
alter table public.notificacoes add constraint notificacoes_tipo_check check (tipo in (
  'convite_enviado', 'interesse_manifestado', 'familia_selecionou', 'convite_aceito',
  'convite_recusado', 'checkin_realizado', 'checkout_realizado',
  'presenca_excepcional_solicitada', 'presenca_excepcional_aprovada',
  'presenca_excepcional_recusada', 'plantao_iniciando', 'plantao_finalizado',
  'intercorrencia_registrada', 'pagamento_confirmado', 'avaliacao_recebida',
  'estoque_critico', 'resumo_diario', 'lembrete_recompra'
));

create or replace function public.gerar_lembretes_recompra(p_data date default current_date)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_material record;
  v_proxima date;
  v_inseridas integer;
  v_total integer := 0;
begin
  for v_material in
    select m.id, m.proxima_recompra_em, m.recompra_intervalo_dias, p.familia_id
    from public.materiais m
    join public.pacientes p on p.id = m.paciente_id
    where m.deletado_em is null
      and p.deletado_em is null
      and m.recompra_intervalo_dias is not null
      and m.proxima_recompra_em <= p_data
    for update of m
  loop
    insert into public.notificacoes (
      usuario_id, tipo, titulo, mensagem, payload, origem_chave
    ) values (
      v_material.familia_id,
      'lembrete_recompra',
      'Lembrete de recompra',
      'Um item do inventario atingiu a data de recompra programada. Consulte os materiais na plataforma.',
      jsonb_build_object('materialId', v_material.id, 'dataProgramada', v_material.proxima_recompra_em),
      'recompra:' || v_material.id::text || ':' || v_material.proxima_recompra_em::text
    ) on conflict (origem_chave) do nothing;
    get diagnostics v_inseridas = row_count;
    v_total := v_total + v_inseridas;

    v_proxima := v_material.proxima_recompra_em;
    while v_proxima <= p_data loop
      v_proxima := v_proxima + v_material.recompra_intervalo_dias;
    end loop;
    update public.materiais set proxima_recompra_em = v_proxima where id = v_material.id;
  end loop;
  return v_total;
end;
$$;

revoke all on function public.gerar_lembretes_recompra(date)
  from public, anon, authenticated;
grant execute on function public.gerar_lembretes_recompra(date) to service_role;
