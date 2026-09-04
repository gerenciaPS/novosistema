-- Modulo 12: resumo diario opcional, agregado e idempotente por email.

alter table public.preferencias_notificacao
  add column resumo_diario_email boolean not null default false,
  add column horario_resumo smallint not null default 8
    check (horario_resumo between 0 and 23);

alter table public.notificacoes drop constraint if exists notificacoes_tipo_check;
alter table public.notificacoes add constraint notificacoes_tipo_check check (tipo in (
  'convite_enviado', 'interesse_manifestado', 'familia_selecionou', 'convite_aceito',
  'convite_recusado', 'checkin_realizado', 'checkout_realizado',
  'presenca_excepcional_solicitada', 'presenca_excepcional_aprovada',
  'presenca_excepcional_recusada', 'plantao_iniciando', 'plantao_finalizado',
  'intercorrencia_registrada', 'pagamento_confirmado', 'avaliacao_recebida',
  'estoque_critico', 'resumo_diario'
));

create or replace function public.enfileirar_canais_notificacao()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_email text;
  v_pref public.preferencias_notificacao%rowtype;
begin
  select * into v_pref from public.preferencias_notificacao where usuario_id = new.usuario_id;
  if new.tipo = any(coalesce(v_pref.tipos_silenciados, '{}')) then return new; end if;
  if new.tipo = 'resumo_diario' and not coalesce(v_pref.resumo_diario_email, false) then
    return new;
  end if;

  if new.canal in ('plataforma', 'email') and coalesce(v_pref.email, true) then
    select email into v_email from public.usuarios where id = new.usuario_id and deletado_em is null;
    if v_email is not null then
      insert into public.notificacoes_email (
        notificacao_id, usuario_id, plantao_id, destinatario, assunto, mensagem
      ) values (new.id, new.usuario_id, new.plantao_id, v_email, new.titulo, new.mensagem)
      on conflict (notificacao_id) do nothing;
    end if;
  end if;

  if new.canal = 'plataforma' and coalesce(v_pref.push, true) then
    insert into public.notificacoes_push (notificacao_id, assinatura_id)
    select new.id, a.id from public.assinaturas_web_push a where a.usuario_id = new.usuario_id
    on conflict (notificacao_id, assinatura_id) do nothing;
  end if;
  return new;
end;
$$;

create or replace function public.gerar_resumos_diarios_email(p_agora timestamptz default now())
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_data_local date := (p_agora at time zone 'America/Sao_Paulo')::date;
  v_hora_local smallint := extract(hour from p_agora at time zone 'America/Sao_Paulo')::smallint;
  v_preferencia record;
  v_nao_lidas integer;
  v_plantoes_proximos integer;
  v_inseridas integer;
  v_total integer := 0;
begin
  for v_preferencia in
    select p.usuario_id
    from public.preferencias_notificacao p
    join public.usuarios u on u.id = p.usuario_id
    where p.email
      and p.resumo_diario_email
      and p.horario_resumo = v_hora_local
      and u.deletado_em is null
  loop
    select count(*)::integer into v_nao_lidas
    from public.notificacoes n
    where n.usuario_id = v_preferencia.usuario_id
      and n.canal = 'plataforma'
      and n.lida_em is null
      and n.criado_em >= p_agora - interval '24 hours'
      and n.criado_em <= p_agora;

    select count(*)::integer into v_plantoes_proximos
    from public.plantoes p
    where p.deletado_em is null
      and p.status in ('agendado', 'em_andamento')
      and p.inicio >= p_agora
      and p.inicio < p_agora + interval '24 hours'
      and (p.familia_id = v_preferencia.usuario_id or p.profissional_id = v_preferencia.usuario_id);

    if v_nao_lidas = 0 and v_plantoes_proximos = 0 then continue; end if;

    insert into public.notificacoes (
      usuario_id, tipo, titulo, mensagem, canal, payload, origem_chave
    ) values (
      v_preferencia.usuario_id,
      'resumo_diario',
      'Resumo diario Quero Cuidar',
      'Voce tem ' || v_nao_lidas || ' notificacao(oes) nao lida(s) e ' ||
        v_plantoes_proximos || ' plantao(oes) nas proximas 24 horas.',
      'email',
      jsonb_build_object(
        'data', v_data_local,
        'notificacoesNaoLidas', v_nao_lidas,
        'plantoesProximos', v_plantoes_proximos
      ),
      'resumo-diario:' || v_data_local::text || ':' || v_preferencia.usuario_id::text
    ) on conflict (origem_chave) do nothing;
    get diagnostics v_inseridas = row_count;
    v_total := v_total + v_inseridas;
  end loop;

  return v_total;
end;
$$;

revoke all on function public.gerar_resumos_diarios_email(timestamptz)
  from public, anon, authenticated;
grant execute on function public.gerar_resumos_diarios_email(timestamptz) to service_role;
