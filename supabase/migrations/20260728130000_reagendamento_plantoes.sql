-- Modulo 05: reagendamento consentido de plantoes ja confirmados.

create table public.solicitacoes_reagendamento_plantao (
  id uuid primary key default gen_random_uuid(),
  plantao_id uuid not null references public.plantoes(id) on delete cascade,
  solicitado_por uuid not null references public.usuarios(id),
  inicio_proposto timestamptz not null,
  fim_proposto timestamptz not null,
  status varchar(20) not null default 'pendente'
    check (status in ('pendente', 'aceita', 'recusada', 'expirada')),
  respondido_por uuid references public.usuarios(id),
  criado_em timestamptz not null default now(),
  respondido_em timestamptz,
  constraint solicitacoes_reagendamento_periodo_valido check (
    fim_proposto > inicio_proposto
    and extract(epoch from (fim_proposto - inicio_proposto)) / 3600 <= 24
  ),
  constraint solicitacoes_reagendamento_resposta_consistente check (
    (status = 'pendente' and respondido_por is null and respondido_em is null)
    or (status <> 'pendente' and respondido_em is not null)
  )
);

create unique index solicitacoes_reagendamento_uma_pendente_idx
on public.solicitacoes_reagendamento_plantao (plantao_id)
where status = 'pendente';

create index solicitacoes_reagendamento_historico_idx
on public.solicitacoes_reagendamento_plantao (plantao_id, criado_em desc);

alter table public.solicitacoes_reagendamento_plantao enable row level security;

create policy solicitacoes_reagendamento_participantes_select
on public.solicitacoes_reagendamento_plantao for select to authenticated
using (
  exists (
    select 1
    from public.plantoes p
    where p.id = solicitacoes_reagendamento_plantao.plantao_id
      and p.deletado_em is null
      and (p.familia_id = (select auth.uid()) or p.profissional_id = (select auth.uid()))
  )
);

revoke insert, update, delete on public.solicitacoes_reagendamento_plantao
  from anon, authenticated;
grant select on public.solicitacoes_reagendamento_plantao to authenticated;

alter table public.notificacoes drop constraint if exists notificacoes_tipo_check;
alter table public.notificacoes add constraint notificacoes_tipo_check check (tipo in (
  'convite_enviado', 'interesse_manifestado', 'familia_selecionou', 'convite_aceito',
  'convite_recusado', 'checkin_realizado', 'checkout_realizado',
  'presenca_excepcional_solicitada', 'presenca_excepcional_aprovada',
  'presenca_excepcional_recusada', 'plantao_iniciando', 'plantao_finalizado',
  'intercorrencia_registrada', 'pagamento_confirmado', 'avaliacao_recebida',
  'estoque_critico', 'resumo_diario', 'lembrete_recompra', 'plantao_expirado',
  'reagendamento_solicitado', 'reagendamento_aceito', 'reagendamento_recusado'
));

create function public.solicitar_reagendamento_plantao(
  p_plantao_id uuid,
  p_inicio_proposto timestamptz,
  p_fim_proposto timestamptz
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_usuario_id uuid := auth.uid();
  v_plantao public.plantoes%rowtype;
  v_solicitacao_id uuid;
begin
  if v_usuario_id is null then
    raise exception 'usuario_nao_autenticado' using errcode = '42501';
  end if;

  select * into v_plantao
  from public.plantoes
  where id = p_plantao_id and deletado_em is null
  for update;

  if not found then
    raise exception 'plantao_nao_encontrado' using errcode = 'P0002';
  end if;
  if v_plantao.familia_id <> v_usuario_id then
    raise exception 'familia_nao_autorizada' using errcode = '42501';
  end if;
  if v_plantao.status <> 'agendado' or v_plantao.profissional_id is null
    or v_plantao.inicio <= now() then
    raise exception 'reagendamento_indisponivel' using errcode = 'P0001';
  end if;
  if p_inicio_proposto <= now() or p_fim_proposto <= p_inicio_proposto
    or p_fim_proposto - p_inicio_proposto <> v_plantao.fim - v_plantao.inicio
    or (p_inicio_proposto = v_plantao.inicio and p_fim_proposto = v_plantao.fim) then
    raise exception 'periodo_reagendamento_invalido' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from public.solicitacoes_reagendamento_plantao
    where plantao_id = p_plantao_id and status = 'pendente'
  ) then
    raise exception 'reagendamento_pendente' using errcode = 'P0001';
  end if;

  insert into public.solicitacoes_reagendamento_plantao (
    plantao_id, solicitado_por, inicio_proposto, fim_proposto
  ) values (
    p_plantao_id, v_usuario_id, p_inicio_proposto, p_fim_proposto
  ) returning id into v_solicitacao_id;

  insert into public.notificacoes (
    usuario_id, plantao_id, tipo, titulo, mensagem, payload, origem_chave
  ) values (
    v_plantao.profissional_id,
    p_plantao_id,
    'reagendamento_solicitado',
    'Novo reagendamento para analisar',
    'A familia propos um novo horario para um plantao confirmado. Consulte a solicitacao na plataforma.',
    jsonb_build_object('solicitacaoId', v_solicitacao_id),
    'reagendamento-solicitado:' || v_solicitacao_id::text
  ) on conflict (origem_chave) do nothing;

  return v_solicitacao_id;
end;
$$;

create function public.responder_reagendamento_plantao(
  p_solicitacao_id uuid,
  p_acao varchar
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_usuario_id uuid := auth.uid();
  v_solicitacao public.solicitacoes_reagendamento_plantao%rowtype;
  v_plantao public.plantoes%rowtype;
  v_tipo varchar(40);
  v_titulo varchar(120);
  v_mensagem text;
begin
  if v_usuario_id is null then
    raise exception 'usuario_nao_autenticado' using errcode = '42501';
  end if;
  if p_acao not in ('aceitar', 'recusar') then
    raise exception 'acao_reagendamento_invalida' using errcode = 'P0001';
  end if;

  select * into v_solicitacao
  from public.solicitacoes_reagendamento_plantao
  where id = p_solicitacao_id
  for update;

  if not found then
    raise exception 'reagendamento_nao_encontrado' using errcode = 'P0002';
  end if;

  select * into v_plantao
  from public.plantoes
  where id = v_solicitacao.plantao_id and deletado_em is null
  for update;

  if not found then
    raise exception 'plantao_nao_encontrado' using errcode = 'P0002';
  end if;
  if v_plantao.profissional_id is distinct from v_usuario_id then
    raise exception 'profissional_nao_autorizado' using errcode = '42501';
  end if;
  if v_solicitacao.status <> 'pendente' or v_plantao.status <> 'agendado'
    or v_plantao.inicio <= now() then
    raise exception 'reagendamento_indisponivel' using errcode = 'P0001';
  end if;

  if p_acao = 'aceitar' then
    if v_solicitacao.inicio_proposto <= now() then
      raise exception 'periodo_reagendamento_invalido' using errcode = 'P0001';
    end if;
    perform pg_advisory_xact_lock(hashtextextended(v_usuario_id::text, 0));
    if public.plantao_tem_conflito_agenda(
      v_usuario_id,
      v_solicitacao.inicio_proposto,
      v_solicitacao.fim_proposto,
      v_plantao.id
    ) then
      raise exception 'conflito_agenda' using errcode = 'P0001';
    end if;

    update public.plantoes
    set inicio = v_solicitacao.inicio_proposto,
        fim = v_solicitacao.fim_proposto
    where id = v_plantao.id;
    update public.solicitacoes_reagendamento_plantao
    set status = 'aceita', respondido_por = v_usuario_id, respondido_em = now()
    where id = v_solicitacao.id;
    v_tipo := 'reagendamento_aceito';
    v_titulo := 'Reagendamento aceito';
    v_mensagem := 'O profissional aceitou o novo horario. O plantao foi atualizado.';
  else
    update public.solicitacoes_reagendamento_plantao
    set status = 'recusada', respondido_por = v_usuario_id, respondido_em = now()
    where id = v_solicitacao.id;
    v_tipo := 'reagendamento_recusado';
    v_titulo := 'Reagendamento recusado';
    v_mensagem := 'O profissional recusou o novo horario. O periodo original foi mantido.';
  end if;

  insert into public.notificacoes (
    usuario_id, plantao_id, tipo, titulo, mensagem, payload, origem_chave
  ) values (
    v_plantao.familia_id,
    v_plantao.id,
    v_tipo,
    v_titulo,
    v_mensagem,
    jsonb_build_object('solicitacaoId', v_solicitacao.id),
    v_tipo || ':' || v_solicitacao.id::text
  ) on conflict (origem_chave) do nothing;

  return v_plantao.id;
end;
$$;

create function public.expirar_reagendamento_ao_mudar_plantao()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if old.status = 'agendado' and new.status <> 'agendado' then
    update public.solicitacoes_reagendamento_plantao
    set status = 'expirada', respondido_em = now()
    where plantao_id = new.id and status = 'pendente';
  end if;
  return new;
end;
$$;

create trigger plantoes_expirar_reagendamento
after update of status on public.plantoes
for each row execute function public.expirar_reagendamento_ao_mudar_plantao();

revoke all on function public.solicitar_reagendamento_plantao(uuid, timestamptz, timestamptz)
  from public, anon;
revoke all on function public.responder_reagendamento_plantao(uuid, varchar)
  from public, anon;
grant execute on function public.solicitar_reagendamento_plantao(uuid, timestamptz, timestamptz)
  to authenticated;
grant execute on function public.responder_reagendamento_plantao(uuid, varchar)
  to authenticated;

revoke all on function public.expirar_reagendamento_ao_mudar_plantao()
  from public, anon, authenticated;
