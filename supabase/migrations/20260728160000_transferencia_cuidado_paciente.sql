-- Modulo 03: transferencia consentida e auditavel de cuidado entre familias.

create table public.transferencias_paciente (
  id uuid primary key default gen_random_uuid(),
  paciente_id uuid not null references public.pacientes(id) on delete restrict,
  familia_origem_id uuid not null references public.usuarios(id) on delete restrict,
  familia_destino_id uuid not null references public.usuarios(id) on delete restrict,
  paciente_nome varchar(200) not null,
  familia_origem_nome varchar(150) not null,
  motivo varchar(500) not null,
  status varchar(20) not null default 'pendente' check (
    status in ('pendente', 'aceita', 'recusada', 'cancelada', 'expirada')
  ),
  criado_em timestamptz not null default now(),
  expira_em timestamptz not null default (now() + interval '7 days'),
  respondido_em timestamptz,
  constraint transferencia_familias_distintas check (familia_origem_id <> familia_destino_id),
  constraint transferencia_prazo_valido check (expira_em > criado_em)
);

create unique index transferencias_paciente_pendente_unica_idx
on public.transferencias_paciente (paciente_id)
where status = 'pendente';
create index transferencias_paciente_destino_idx
on public.transferencias_paciente (familia_destino_id, criado_em desc);
create index transferencias_paciente_origem_idx
on public.transferencias_paciente (familia_origem_id, criado_em desc);

alter table public.transferencias_paciente enable row level security;
create policy transferencias_paciente_participantes_select
on public.transferencias_paciente for select to authenticated
using (
  familia_origem_id = (select auth.uid())
  or familia_destino_id = (select auth.uid())
);
revoke all on public.transferencias_paciente from public, anon, authenticated;
grant select on public.transferencias_paciente to authenticated;
grant all on public.transferencias_paciente to service_role;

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
  'recorrencia_solicitada', 'recorrencia_aceita', 'recorrencia_recusada',
  'transferencia_paciente_solicitada', 'transferencia_paciente_aceita',
  'transferencia_paciente_recusada', 'transferencia_paciente_cancelada',
  'transferencia_paciente_expirada'
));

create function public.validar_paciente_transferivel(
  p_paciente_id uuid,
  p_familia_origem_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1 from public.plantoes
    where paciente_id = p_paciente_id
      and familia_id = p_familia_origem_id
      and deletado_em is null
      and status in (
        'vago', 'convite_enviado', 'interesse_manifestado', 'em_negociacao',
        'agendado', 'em_andamento'
      )
  ) then
    raise exception 'transferencia_paciente_plantao_ativo' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from public.pacientes p
    where p.id = p_paciente_id and p.foto_url is not null
  ) or exists (
    select 1 from public.materiais m
    where m.paciente_id = p_paciente_id and m.deletado_em is null and m.foto_url is not null
  ) then
    raise exception 'transferencia_paciente_fotos_pendentes' using errcode = 'P0001';
  end if;
end;
$$;

create function public.solicitar_minha_transferencia_paciente(
  p_paciente_id uuid,
  p_email_destino varchar,
  p_motivo varchar
)
returns setof public.transferencias_paciente
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_origem_id uuid := auth.uid();
  v_destino_id uuid;
  v_paciente public.pacientes%rowtype;
  v_origem_nome varchar;
  v_transferencia public.transferencias_paciente%rowtype;
begin
  if v_origem_id is null then
    raise exception 'autenticacao obrigatoria' using errcode = '42501';
  end if;
  select * into v_paciente from public.pacientes
  where id = p_paciente_id and familia_id = v_origem_id and deletado_em is null
  for update;
  if not found then
    raise exception 'paciente nao encontrado' using errcode = 'P0002';
  end if;
  select u.id into v_destino_id
  from public.usuarios u
  where lower(u.email) = lower(btrim(p_email_destino))
    and u.tipo = 'familia' and u.perfil_completo and u.email_verificado
    and u.deletado_em is null;
  if v_destino_id is null or v_destino_id = v_origem_id then
    raise exception 'familia destino invalida' using errcode = 'P0002';
  end if;
  if char_length(btrim(p_motivo)) < 10 or char_length(btrim(p_motivo)) > 500 then
    raise exception 'motivo invalido' using errcode = '22023';
  end if;
  perform public.validar_paciente_transferivel(v_paciente.id, v_origem_id);
  select nome_completo into v_origem_nome
  from public.perfis_familia where usuario_id = v_origem_id;

  insert into public.transferencias_paciente (
    paciente_id, familia_origem_id, familia_destino_id, paciente_nome,
    familia_origem_nome, motivo
  ) values (
    v_paciente.id, v_origem_id, v_destino_id, v_paciente.nome_completo,
    v_origem_nome, btrim(p_motivo)
  ) returning * into v_transferencia;
  insert into public.notificacoes (
    usuario_id, tipo, titulo, mensagem, payload, origem_chave
  ) values (
    v_destino_id, 'transferencia_paciente_solicitada', 'Transferencia de cuidado recebida',
    'Outra familia solicitou a transferencia consentida de uma pessoa assistida.',
    jsonb_build_object('transferenciaId', v_transferencia.id),
    'transferencia-paciente-solicitada:' || v_transferencia.id::text
  );
  return next v_transferencia;
end;
$$;

create function public.responder_minha_transferencia_paciente(
  p_transferencia_id uuid,
  p_aceitar boolean
)
returns setof public.transferencias_paciente
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_destino_id uuid := auth.uid();
  v_transferencia public.transferencias_paciente%rowtype;
  v_agora timestamptz := clock_timestamp();
begin
  select * into v_transferencia from public.transferencias_paciente
  where id = p_transferencia_id and familia_destino_id = v_destino_id and status = 'pendente'
  for update;
  if not found then
    raise exception 'transferencia nao encontrada' using errcode = 'P0002';
  end if;
  if v_agora >= v_transferencia.expira_em then
    update public.transferencias_paciente
    set status = 'expirada', respondido_em = v_agora
    where id = v_transferencia.id returning * into v_transferencia;
    return next v_transferencia;
    return;
  end if;
  if p_aceitar then
    perform 1 from public.pacientes
    where id = v_transferencia.paciente_id
      and familia_id = v_transferencia.familia_origem_id
      and deletado_em is null
    for update;
    if not found then
      raise exception 'paciente nao encontrado' using errcode = 'P0002';
    end if;
    perform public.validar_paciente_transferivel(
      v_transferencia.paciente_id, v_transferencia.familia_origem_id
    );
    update public.pacientes
    set familia_id = v_transferencia.familia_destino_id
    where id = v_transferencia.paciente_id;
    update public.acessos_externos_prontuario
    set revogado_em = coalesce(revogado_em, v_agora)
    where paciente_id = v_transferencia.paciente_id and revogado_em is null;
  end if;
  update public.transferencias_paciente
  set status = case when p_aceitar then 'aceita' else 'recusada' end,
      respondido_em = v_agora
  where id = v_transferencia.id returning * into v_transferencia;
  insert into public.notificacoes (
    usuario_id, tipo, titulo, mensagem, payload, origem_chave
  ) values (
    v_transferencia.familia_origem_id,
    case when p_aceitar then 'transferencia_paciente_aceita'
      else 'transferencia_paciente_recusada' end,
    case when p_aceitar then 'Transferencia de cuidado aceita'
      else 'Transferencia de cuidado recusada' end,
    case when p_aceitar then 'A familia de destino aceitou assumir os proximos cuidados.'
      else 'A familia de destino recusou a transferencia de cuidado.' end,
    jsonb_build_object('transferenciaId', v_transferencia.id),
    'transferencia-paciente-resposta:' || v_transferencia.id::text
  );
  return next v_transferencia;
end;
$$;

create function public.cancelar_minha_transferencia_paciente(p_transferencia_id uuid)
returns setof public.transferencias_paciente
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_transferencia public.transferencias_paciente%rowtype;
begin
  update public.transferencias_paciente
  set status = 'cancelada', respondido_em = clock_timestamp()
  where id = p_transferencia_id and familia_origem_id = auth.uid() and status = 'pendente'
  returning * into v_transferencia;
  if not found then
    raise exception 'transferencia nao encontrada' using errcode = 'P0002';
  end if;
  insert into public.notificacoes (
    usuario_id, tipo, titulo, mensagem, payload, origem_chave
  ) values (
    v_transferencia.familia_destino_id, 'transferencia_paciente_cancelada',
    'Transferencia de cuidado cancelada',
    'A familia de origem cancelou a solicitacao de transferencia.',
    jsonb_build_object('transferenciaId', v_transferencia.id),
    'transferencia-paciente-cancelada:' || v_transferencia.id::text
  );
  return next v_transferencia;
end;
$$;

create function public.processar_expiracoes_transferencias_paciente(p_agora timestamptz default now())
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_total integer;
begin
  with expiradas as (
    update public.transferencias_paciente
    set status = 'expirada', respondido_em = p_agora
    where status = 'pendente' and expira_em <= p_agora
    returning id, familia_origem_id, familia_destino_id
  ), avisos as (
    insert into public.notificacoes (
      usuario_id, tipo, titulo, mensagem, payload, origem_chave
    )
    select destinatario, 'transferencia_paciente_expirada',
      'Transferencia de cuidado expirada',
      'A solicitacao nao foi respondida dentro de 7 dias.',
      jsonb_build_object('transferenciaId', e.id),
      'transferencia-paciente-expirada:' || e.id::text || ':' || destinatario::text
    from expiradas e
    cross join lateral unnest(array[e.familia_origem_id, e.familia_destino_id]) destinatario
    on conflict (origem_chave) do nothing
  )
  select count(*) into v_total from expiradas;
  return v_total;
end;
$$;

revoke all on function public.validar_paciente_transferivel(uuid, uuid)
  from public, anon, authenticated;
revoke all on function public.solicitar_minha_transferencia_paciente(uuid, varchar, varchar)
  from public, anon;
revoke all on function public.responder_minha_transferencia_paciente(uuid, boolean)
  from public, anon;
revoke all on function public.cancelar_minha_transferencia_paciente(uuid)
  from public, anon;
revoke all on function public.processar_expiracoes_transferencias_paciente(timestamptz)
  from public, anon, authenticated;
grant execute on function public.solicitar_minha_transferencia_paciente(uuid, varchar, varchar)
  to authenticated;
grant execute on function public.responder_minha_transferencia_paciente(uuid, boolean)
  to authenticated;
grant execute on function public.cancelar_minha_transferencia_paciente(uuid)
  to authenticated;
grant execute on function public.processar_expiracoes_transferencias_paciente(timestamptz)
  to service_role;
