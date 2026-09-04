-- Modulo 05: series finitas de plantoes, ativadas somente com consentimento profissional.

create table public.series_plantoes (
  id uuid primary key default gen_random_uuid(),
  plantao_base_id uuid not null references public.plantoes(id) on delete cascade,
  familia_id uuid not null references public.usuarios(id),
  profissional_id uuid not null references public.usuarios(id),
  intervalo_dias smallint not null check (intervalo_dias in (7, 14, 28)),
  total_ocorrencias smallint not null check (total_ocorrencias between 2 and 12),
  status varchar(20) not null default 'pendente'
    check (status in ('pendente', 'ativa', 'recusada', 'expirada')),
  solicitado_por uuid not null references public.usuarios(id),
  respondido_por uuid references public.usuarios(id),
  criado_em timestamptz not null default now(),
  respondido_em timestamptz,
  constraint series_plantoes_resposta_consistente check (
    (status = 'pendente' and respondido_por is null and respondido_em is null)
    or (status <> 'pendente' and respondido_em is not null)
  )
);

create unique index series_plantoes_base_vigente_idx
on public.series_plantoes (plantao_base_id)
where status in ('pendente', 'ativa');

create index series_plantoes_participantes_idx
on public.series_plantoes (familia_id, profissional_id, criado_em desc);

alter table public.plantoes
  add column serie_id uuid references public.series_plantoes(id),
  add column numero_ocorrencia smallint check (numero_ocorrencia between 1 and 12),
  add constraint plantoes_serie_ocorrencia_completa check (
    (serie_id is null and numero_ocorrencia is null)
    or (serie_id is not null and numero_ocorrencia is not null)
  );

create unique index plantoes_serie_numero_idx
on public.plantoes (serie_id, numero_ocorrencia)
where serie_id is not null;

alter table public.series_plantoes enable row level security;

create policy series_plantoes_participantes_select
on public.series_plantoes for select to authenticated
using (familia_id = (select auth.uid()) or profissional_id = (select auth.uid()));

revoke all on public.series_plantoes from anon, authenticated;
grant select on public.series_plantoes to authenticated;

alter table public.notificacoes drop constraint if exists notificacoes_tipo_check;
alter table public.notificacoes add constraint notificacoes_tipo_check check (tipo in (
  'convite_enviado', 'interesse_manifestado', 'familia_selecionou', 'convite_aceito',
  'convite_recusado', 'checkin_realizado', 'checkout_realizado',
  'presenca_excepcional_solicitada', 'presenca_excepcional_aprovada',
  'presenca_excepcional_recusada', 'plantao_iniciando', 'plantao_finalizado',
  'intercorrencia_registrada', 'pagamento_confirmado', 'avaliacao_recebida',
  'estoque_critico', 'resumo_diario', 'lembrete_recompra', 'plantao_expirado',
  'reagendamento_solicitado', 'reagendamento_aceito', 'reagendamento_recusado',
  'recorrencia_solicitada', 'recorrencia_aceita', 'recorrencia_recusada'
));

create function public.solicitar_recorrencia_plantao(
  p_plantao_id uuid,
  p_intervalo_dias smallint,
  p_total_ocorrencias smallint
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_usuario_id uuid := auth.uid();
  v_plantao public.plantoes%rowtype;
  v_serie_id uuid;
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
    or v_plantao.inicio <= now() or v_plantao.serie_id is not null then
    raise exception 'recorrencia_indisponivel' using errcode = 'P0001';
  end if;
  if p_intervalo_dias not in (7, 14, 28) or p_total_ocorrencias not between 2 and 12 then
    raise exception 'configuracao_recorrencia_invalida' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from public.series_plantoes
    where plantao_base_id = p_plantao_id and status in ('pendente', 'ativa')
  ) then
    raise exception 'recorrencia_pendente' using errcode = 'P0001';
  end if;

  insert into public.series_plantoes (
    plantao_base_id,
    familia_id,
    profissional_id,
    intervalo_dias,
    total_ocorrencias,
    solicitado_por
  ) values (
    v_plantao.id,
    v_plantao.familia_id,
    v_plantao.profissional_id,
    p_intervalo_dias,
    p_total_ocorrencias,
    v_usuario_id
  ) returning id into v_serie_id;

  insert into public.notificacoes (
    usuario_id, plantao_id, tipo, titulo, mensagem, payload, origem_chave
  ) values (
    v_plantao.profissional_id,
    v_plantao.id,
    'recorrencia_solicitada',
    'Nova serie de plantoes para analisar',
    'A familia propos uma serie finita a partir de um plantao confirmado. Consulte os detalhes na plataforma.',
    jsonb_build_object('serieId', v_serie_id),
    'recorrencia-solicitada:' || v_serie_id::text
  ) on conflict (origem_chave) do nothing;

  return v_serie_id;
end;
$$;

create function public.responder_recorrencia_plantao(
  p_serie_id uuid,
  p_acao varchar
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_usuario_id uuid := auth.uid();
  v_serie public.series_plantoes%rowtype;
  v_plantao public.plantoes%rowtype;
  v_inicio timestamptz;
  v_fim timestamptz;
  v_novo_plantao_id uuid;
  v_aceite_id uuid;
  v_tipo varchar(40);
  v_titulo varchar(120);
  v_mensagem text;
begin
  if v_usuario_id is null then
    raise exception 'usuario_nao_autenticado' using errcode = '42501';
  end if;
  if p_acao not in ('aceitar', 'recusar') then
    raise exception 'acao_recorrencia_invalida' using errcode = 'P0001';
  end if;

  select * into v_serie
  from public.series_plantoes
  where id = p_serie_id
  for update;

  if not found then
    raise exception 'recorrencia_nao_encontrada' using errcode = 'P0002';
  end if;

  select * into v_plantao
  from public.plantoes
  where id = v_serie.plantao_base_id and deletado_em is null
  for update;

  if not found then
    raise exception 'plantao_nao_encontrado' using errcode = 'P0002';
  end if;
  if v_serie.profissional_id <> v_usuario_id then
    raise exception 'profissional_nao_autorizado' using errcode = '42501';
  end if;
  if v_serie.status <> 'pendente' or v_plantao.status <> 'agendado'
    or v_plantao.inicio <= now() or v_plantao.serie_id is not null then
    raise exception 'recorrencia_indisponivel' using errcode = 'P0001';
  end if;

  if p_acao = 'aceitar' then
    perform pg_advisory_xact_lock(hashtextextended(v_usuario_id::text, 0));

    for v_numero in 2..v_serie.total_ocorrencias loop
      v_inicio := v_plantao.inicio + make_interval(days => v_serie.intervalo_dias * (v_numero - 1));
      v_fim := v_plantao.fim + make_interval(days => v_serie.intervalo_dias * (v_numero - 1));
      if v_inicio <= now() or public.plantao_tem_conflito_agenda(
        v_usuario_id, v_inicio, v_fim, v_plantao.id
      ) then
        raise exception 'conflito_agenda' using errcode = 'P0001';
      end if;
    end loop;

    update public.plantoes
    set serie_id = v_serie.id, numero_ocorrencia = 1
    where id = v_plantao.id;

    for v_numero in 2..v_serie.total_ocorrencias loop
      v_inicio := v_plantao.inicio + make_interval(days => v_serie.intervalo_dias * (v_numero - 1));
      v_fim := v_plantao.fim + make_interval(days => v_serie.intervalo_dias * (v_numero - 1));

      insert into public.plantoes (
        familia_id, paciente_id, profissional_id, tipo_solicitacao, modo_escala, status,
        inicio, fim, valor_bruto, taxa_plataforma, valor_liquido, alerta_trabalhista,
        serie_id, numero_ocorrencia
      ) values (
        v_plantao.familia_id,
        v_plantao.paciente_id,
        v_plantao.profissional_id,
        'convite_direto',
        v_plantao.modo_escala,
        'agendado',
        v_inicio,
        v_fim,
        v_plantao.valor_bruto,
        v_plantao.taxa_plataforma,
        v_plantao.valor_liquido,
        v_plantao.alerta_trabalhista,
        v_serie.id,
        v_numero
      ) returning id into v_novo_plantao_id;

      if v_plantao.alerta_trabalhista then
        insert into public.aceites_risco_trabalhista (
          plantao_id, familia_id, motivo, detalhes
        ) values (
          v_novo_plantao_id,
          v_plantao.familia_id,
          'serie_recorrente_acima_12h',
          jsonb_build_object('serieId', v_serie.id, 'ocorrencia', v_numero)
        ) returning id into v_aceite_id;
        update public.plantoes set aceite_risco_id = v_aceite_id where id = v_novo_plantao_id;
      end if;
    end loop;

    update public.series_plantoes
    set status = 'ativa', respondido_por = v_usuario_id, respondido_em = now()
    where id = v_serie.id;
    v_tipo := 'recorrencia_aceita';
    v_titulo := 'Serie de plantoes aceita';
    v_mensagem := 'O profissional aceitou a serie. As ocorrencias futuras foram agendadas.';
  else
    update public.series_plantoes
    set status = 'recusada', respondido_por = v_usuario_id, respondido_em = now()
    where id = v_serie.id;
    v_tipo := 'recorrencia_recusada';
    v_titulo := 'Serie de plantoes recusada';
    v_mensagem := 'O profissional recusou a serie. Nenhuma nova ocorrencia foi criada.';
  end if;

  insert into public.notificacoes (
    usuario_id, plantao_id, tipo, titulo, mensagem, payload, origem_chave
  ) values (
    v_serie.familia_id,
    v_serie.plantao_base_id,
    v_tipo,
    v_titulo,
    v_mensagem,
    jsonb_build_object('serieId', v_serie.id),
    v_tipo || ':' || v_serie.id::text
  ) on conflict (origem_chave) do nothing;

  return v_serie.id;
end;
$$;

create function public.expirar_recorrencia_ao_mudar_plantao()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.status = 'agendado' and new.status <> 'agendado' then
    update public.series_plantoes
    set status = 'expirada', respondido_em = now()
    where plantao_base_id = new.id and status = 'pendente';
  end if;
  return new;
end;
$$;

create trigger plantoes_expirar_recorrencia
after update of status on public.plantoes
for each row execute function public.expirar_recorrencia_ao_mudar_plantao();

revoke all on function public.solicitar_recorrencia_plantao(uuid, smallint, smallint)
  from public, anon;
revoke all on function public.responder_recorrencia_plantao(uuid, varchar)
  from public, anon;
grant execute on function public.solicitar_recorrencia_plantao(uuid, smallint, smallint)
  to authenticated;
grant execute on function public.responder_recorrencia_plantao(uuid, varchar)
  to authenticated;
revoke all on function public.expirar_recorrencia_ao_mudar_plantao()
  from public, anon, authenticated;
