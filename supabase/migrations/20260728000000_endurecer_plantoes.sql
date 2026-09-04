-- Modulo 05: transicoes autenticadas e atomicas do ciclo de plantoes.

create or replace function public.plantao_profissional_elegivel(p_profissional_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.usuarios
    where id = p_profissional_id
      and tipo in ('cuidador', 'tecnico', 'enfermeiro')
      and perfil_completo
      and deletado_em is null
  );
$$;

create or replace function public.plantao_tem_conflito_agenda(
  p_profissional_id uuid,
  p_inicio timestamptz,
  p_fim timestamptz,
  p_excluir_plantao_id uuid default null
)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.plantoes
    where profissional_id = p_profissional_id
      and status in ('agendado', 'em_andamento')
      and inicio < p_fim
      and fim > p_inicio
      and deletado_em is null
      and (p_excluir_plantao_id is null or id <> p_excluir_plantao_id)
  );
$$;

create or replace function public.criar_meu_plantao(
  p_paciente_id uuid,
  p_profissional_id uuid,
  p_tipo_solicitacao varchar,
  p_modo_escala varchar,
  p_inicio timestamptz,
  p_fim timestamptz,
  p_valor_bruto numeric,
  p_aceitar_risco_trabalhista boolean default false
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_familia_id uuid := auth.uid();
  v_plantao_id uuid;
  v_aceite_id uuid;
  v_duracao numeric;
  v_alerta boolean;
  v_taxa numeric(10,2);
begin
  if v_familia_id is null or not exists (
    select 1 from public.usuarios
    where id = v_familia_id and tipo = 'familia' and perfil_completo and deletado_em is null
  ) then
    raise exception 'familia_nao_autorizada' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.pacientes
    where id = p_paciente_id and familia_id = v_familia_id and deletado_em is null
  ) then
    raise exception 'paciente_nao_encontrado' using errcode = 'P0002';
  end if;

  v_duracao := extract(epoch from (p_fim - p_inicio)) / 3600;
  if v_duracao <= 0 or v_duracao > 24 then
    raise exception 'duracao_plantao_invalida' using errcode = 'P0001';
  end if;
  v_alerta := v_duracao > 12;
  if v_alerta and not p_aceitar_risco_trabalhista then
    raise exception 'risco_trabalhista_nao_aceito' using errcode = 'P0001';
  end if;
  if p_tipo_solicitacao not in ('convite_direto', 'demanda_aberta')
    or p_modo_escala not in ('inteligente', 'livre', 'rapida', 'customizada')
    or p_valor_bruto < 0 then
    raise exception 'dados_plantao_invalidos' using errcode = 'P0001';
  end if;
  if p_tipo_solicitacao = 'convite_direto' and p_profissional_id is null then
    raise exception 'convite_sem_profissional' using errcode = 'P0001';
  end if;
  if p_profissional_id is not null then
    if not public.plantao_profissional_elegivel(p_profissional_id) then
      raise exception 'profissional_nao_encontrado' using errcode = 'P0002';
    end if;
    perform pg_advisory_xact_lock(hashtextextended(p_profissional_id::text, 0));
    if public.plantao_tem_conflito_agenda(p_profissional_id, p_inicio, p_fim) then
      raise exception 'conflito_agenda' using errcode = 'P0001';
    end if;
  end if;

  v_taxa := round(p_valor_bruto * 0.15, 2);
  insert into public.plantoes (
    familia_id, paciente_id, profissional_id, tipo_solicitacao, modo_escala, status,
    inicio, fim, valor_bruto, taxa_plataforma, valor_liquido, alerta_trabalhista
  ) values (
    v_familia_id, p_paciente_id, p_profissional_id, p_tipo_solicitacao, p_modo_escala,
    case when p_tipo_solicitacao = 'convite_direto' then 'convite_enviado' else 'vago' end,
    p_inicio, p_fim, p_valor_bruto, v_taxa, p_valor_bruto - v_taxa, v_alerta
  ) returning id into v_plantao_id;

  if v_alerta then
    insert into public.aceites_risco_trabalhista (plantao_id, familia_id, motivo, detalhes)
    values (
      v_plantao_id, v_familia_id, 'duracao_maior_12h',
      jsonb_build_object('duracaoHoras', v_duracao)
    ) returning id into v_aceite_id;
    update public.plantoes set aceite_risco_id = v_aceite_id where id = v_plantao_id;
  end if;

  if p_tipo_solicitacao = 'convite_direto' then
    insert into public.convites_plantao (plantao_id, profissional_id, status)
    values (v_plantao_id, p_profissional_id, 'enviado');
    insert into public.notificacoes (usuario_id, plantao_id, tipo, titulo, mensagem)
    values (
      p_profissional_id, v_plantao_id, 'convite_enviado', 'Convite de plantao recebido',
      'Uma familia enviou um convite direto de plantao para voce.'
    );
  end if;
  return v_plantao_id;
end;
$$;

create or replace function public.transicionar_meu_plantao(
  p_plantao_id uuid,
  p_acao varchar,
  p_profissional_id uuid default null,
  p_mensagem text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_usuario_id uuid := auth.uid();
  v_plantao public.plantoes%rowtype;
  v_interesse_id uuid;
  v_aceite_id uuid;
  v_agora timestamptz := now();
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

  if p_acao = 'cancelar' then
    if v_plantao.familia_id <> v_usuario_id then
      raise exception 'plantao_nao_encontrado' using errcode = 'P0002';
    end if;
    if v_plantao.status in ('em_andamento', 'finalizado') then
      raise exception 'transicao_invalida' using errcode = 'P0001';
    end if;
    update public.plantoes
    set status = 'cancelado', cancelado_por = v_usuario_id
    where id = p_plantao_id;

  elsif p_acao = 'convidar' then
    if v_plantao.familia_id <> v_usuario_id then
      raise exception 'plantao_nao_encontrado' using errcode = 'P0002';
    end if;
    if v_plantao.status not in ('vago', 'interesse_manifestado') then
      raise exception 'transicao_invalida' using errcode = 'P0001';
    end if;
    if not public.plantao_profissional_elegivel(p_profissional_id) then
      raise exception 'profissional_nao_encontrado' using errcode = 'P0002';
    end if;
    perform pg_advisory_xact_lock(hashtextextended(p_profissional_id::text, 0));
    if public.plantao_tem_conflito_agenda(
      p_profissional_id, v_plantao.inicio, v_plantao.fim, p_plantao_id
    ) then
      raise exception 'conflito_agenda' using errcode = 'P0001';
    end if;
    insert into public.convites_plantao (plantao_id, profissional_id, status)
    values (p_plantao_id, p_profissional_id, 'enviado')
    on conflict (plantao_id, profissional_id) do update
    set status = 'enviado', respondido_em = null;
    update public.plantoes
    set profissional_id = p_profissional_id, status = 'convite_enviado'
    where id = p_plantao_id;
    insert into public.notificacoes (usuario_id, plantao_id, tipo, titulo, mensagem)
    values (
      p_profissional_id, p_plantao_id, 'convite_enviado', 'Convite de plantao recebido',
      'Uma familia enviou um convite direto de plantao para voce.'
    );

  elsif p_acao = 'manifestar_interesse' then
    if not exists (
      select 1 from public.usuarios
      where id = v_usuario_id and tipo in ('cuidador', 'tecnico', 'enfermeiro')
        and perfil_completo and deletado_em is null
    ) then
      raise exception 'profissional_nao_autorizado' using errcode = '42501';
    end if;
    if v_plantao.tipo_solicitacao <> 'demanda_aberta'
      or v_plantao.status not in ('vago', 'interesse_manifestado') then
      raise exception 'transicao_invalida' using errcode = 'P0001';
    end if;
    insert into public.interesses_plantao (
      plantao_id, profissional_id, status, mensagem
    ) values (
      p_plantao_id, v_usuario_id, 'manifestado', nullif(p_mensagem, '')
    ) returning id into v_interesse_id;
    update public.plantoes set status = 'interesse_manifestado' where id = p_plantao_id;
    insert into public.notificacoes (usuario_id, plantao_id, tipo, titulo, mensagem)
    values (
      v_plantao.familia_id, p_plantao_id, 'interesse_manifestado',
      'Novo interesse no plantao', 'Um profissional manifestou interesse na demanda aberta.'
    );

  elsif p_acao = 'selecionar_profissional' then
    if v_plantao.familia_id <> v_usuario_id then
      raise exception 'plantao_nao_encontrado' using errcode = 'P0002';
    end if;
    if v_plantao.tipo_solicitacao <> 'demanda_aberta' then
      raise exception 'transicao_invalida' using errcode = 'P0001';
    end if;
    select id into v_interesse_id
    from public.interesses_plantao
    where plantao_id = p_plantao_id
      and profissional_id = p_profissional_id
      and status = 'manifestado'
    for update;
    if not found then
      raise exception 'interesse_nao_encontrado' using errcode = 'P0002';
    end if;
    perform pg_advisory_xact_lock(hashtextextended(p_profissional_id::text, 0));
    if public.plantao_tem_conflito_agenda(
      p_profissional_id, v_plantao.inicio, v_plantao.fim, p_plantao_id
    ) then
      raise exception 'conflito_agenda' using errcode = 'P0001';
    end if;
    update public.interesses_plantao
    set status = 'nao_selecionado', respondido_em = v_agora
    where plantao_id = p_plantao_id
      and profissional_id <> p_profissional_id
      and status = 'manifestado';
    update public.interesses_plantao
    set status = 'selecionado', respondido_em = v_agora
    where id = v_interesse_id;
    update public.plantoes
    set profissional_id = p_profissional_id, status = 'agendado'
    where id = p_plantao_id;
    insert into public.notificacoes (usuario_id, plantao_id, tipo, titulo, mensagem)
    values
      (
        p_profissional_id, p_plantao_id, 'familia_selecionou', 'Voce foi selecionado',
        'A familia selecionou voce para o plantao.'
      ),
      (
        v_plantao.familia_id, p_plantao_id, 'familia_selecionou',
        'Profissional selecionado',
        'Sua selecao de profissional foi registrada para o plantao.'
      );

  elsif p_acao in ('aceitar_convite', 'recusar_convite') then
    if v_plantao.profissional_id <> v_usuario_id
      or v_plantao.tipo_solicitacao <> 'convite_direto'
      or v_plantao.status <> 'convite_enviado' then
      raise exception 'transicao_invalida' using errcode = 'P0001';
    end if;
    if p_acao = 'aceitar_convite' then
      perform pg_advisory_xact_lock(hashtextextended(v_usuario_id::text, 0));
      if public.plantao_tem_conflito_agenda(
        v_usuario_id, v_plantao.inicio, v_plantao.fim, p_plantao_id
      ) then
        raise exception 'conflito_agenda' using errcode = 'P0001';
      end if;
      update public.convites_plantao
      set status = 'aceito', respondido_em = v_agora
      where plantao_id = p_plantao_id and profissional_id = v_usuario_id;
      update public.plantoes set status = 'agendado' where id = p_plantao_id;
      insert into public.notificacoes (usuario_id, plantao_id, tipo, titulo, mensagem)
      values
        (
          v_plantao.familia_id, p_plantao_id, 'convite_aceito', 'Convite aceito',
          'O profissional aceitou o convite direto de plantao.'
        ),
        (
          v_usuario_id, p_plantao_id, 'convite_aceito', 'Plantao confirmado',
          'Voce aceitou o convite e o plantao foi agendado.'
        );
    else
      update public.convites_plantao
      set status = 'recusado', respondido_em = v_agora
      where plantao_id = p_plantao_id and profissional_id = v_usuario_id;
      update public.plantoes set status = 'recusado' where id = p_plantao_id;
      insert into public.notificacoes (usuario_id, plantao_id, tipo, titulo, mensagem)
      values (
        v_plantao.familia_id, p_plantao_id, 'convite_recusado', 'Convite recusado',
        'O profissional recusou o convite direto de plantao.'
      );
    end if;

  elsif p_acao = 'aceitar_risco' then
    if v_plantao.familia_id <> v_usuario_id then
      raise exception 'plantao_nao_encontrado' using errcode = 'P0002';
    end if;
    if not v_plantao.alerta_trabalhista then
      raise exception 'transicao_invalida' using errcode = 'P0001';
    end if;
    if v_plantao.aceite_risco_id is null then
      insert into public.aceites_risco_trabalhista (plantao_id, familia_id, motivo, detalhes)
      values (
        p_plantao_id, v_usuario_id, 'duracao_maior_12h',
        jsonb_build_object('duracaoHoras', v_plantao.duracao_horas)
      ) returning id into v_aceite_id;
      update public.plantoes set aceite_risco_id = v_aceite_id where id = p_plantao_id;
    end if;
  else
    raise exception 'acao_plantao_invalida' using errcode = 'P0001';
  end if;

  return jsonb_build_object(
    'plantao_id', p_plantao_id,
    'interesse_id', v_interesse_id
  );
end;
$$;

create or replace function public.negociar_meu_plantao(
  p_plantao_id uuid,
  p_acao varchar,
  p_negociacao_id uuid default null,
  p_valor_proposto numeric default null,
  p_observacoes text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_usuario_id uuid := auth.uid();
  v_plantao public.plantoes%rowtype;
  v_negociacao public.negociacoes_plantao%rowtype;
  v_papel varchar;
  v_rodada integer;
  v_taxa numeric(10,2);
begin
  if v_usuario_id is null then
    raise exception 'usuario_nao_autenticado' using errcode = '42501';
  end if;
  select * into v_plantao
  from public.plantoes
  where id = p_plantao_id and deletado_em is null
  for update;
  if not found
    or (v_usuario_id <> v_plantao.familia_id and v_usuario_id <> v_plantao.profissional_id) then
    raise exception 'plantao_nao_encontrado' using errcode = 'P0002';
  end if;
  v_papel := case when v_usuario_id = v_plantao.familia_id then 'familia' else 'profissional' end;

  select * into v_negociacao
  from public.negociacoes_plantao
  where plantao_id = p_plantao_id
  order by rodada desc
  limit 1
  for update;

  if p_acao = 'propor' then
    if v_plantao.status not in ('convite_enviado', 'em_negociacao')
      or (v_papel = 'profissional' and v_plantao.status <> 'em_negociacao')
      or p_valor_proposto is null
      or p_valor_proposto < round(v_plantao.valor_bruto * 0.70, 2)
      or (
        v_papel = 'familia' and v_plantao.status = 'convite_enviado'
        and p_valor_proposto = v_plantao.valor_bruto
      )
      or (v_negociacao.id is not null and v_negociacao.status = 'aceita')
      or (v_negociacao.id is not null and v_negociacao.proponente = v_papel) then
      raise exception 'negociacao_invalida' using errcode = 'P0001';
    end if;
    select count(*) + 1 into v_rodada
    from public.negociacoes_plantao where plantao_id = p_plantao_id;
    if v_rodada > 3 then
      raise exception 'negociacao_invalida' using errcode = 'P0001';
    end if;
    if v_negociacao.id is not null and v_negociacao.status in ('proposta', 'contraproposta') then
      update public.negociacoes_plantao set status = 'recusada' where id = v_negociacao.id;
    end if;
    insert into public.negociacoes_plantao (
      plantao_id, rodada, proponente, valor_proposto, observacoes, status
    ) values (
      p_plantao_id, v_rodada, v_papel, p_valor_proposto, nullif(p_observacoes, ''),
      case when v_rodada = 1 then 'proposta' else 'contraproposta' end
    ) returning * into v_negociacao;
    update public.plantoes set status = 'em_negociacao' where id = p_plantao_id;

  elsif p_acao in ('aceitar', 'recusar') then
    if v_plantao.status <> 'em_negociacao'
      or v_negociacao.id is null
      or v_negociacao.id <> p_negociacao_id
      or v_negociacao.status not in ('proposta', 'contraproposta')
      or v_negociacao.proponente = v_papel then
      raise exception 'negociacao_invalida' using errcode = 'P0001';
    end if;
    if p_acao = 'aceitar' then
      perform pg_advisory_xact_lock(hashtextextended(v_plantao.profissional_id::text, 0));
      if public.plantao_tem_conflito_agenda(
        v_plantao.profissional_id, v_plantao.inicio, v_plantao.fim, p_plantao_id
      ) then
        raise exception 'conflito_agenda' using errcode = 'P0001';
      end if;
      update public.negociacoes_plantao set status = 'aceita' where id = v_negociacao.id;
      v_taxa := round(v_negociacao.valor_proposto * 0.15, 2);
      update public.plantoes
      set status = 'agendado', valor_bruto = v_negociacao.valor_proposto,
        taxa_plataforma = v_taxa, valor_liquido = v_negociacao.valor_proposto - v_taxa
      where id = p_plantao_id;
    else
      update public.negociacoes_plantao
      set status = case when v_negociacao.rodada >= 3 then 'sem_acordo' else 'recusada' end
      where id = v_negociacao.id;
      if v_negociacao.rodada >= 3 then
        update public.plantoes
        set status = 'vago', tipo_solicitacao = 'demanda_aberta', profissional_id = null
        where id = p_plantao_id;
      end if;
    end if;
  else
    raise exception 'acao_negociacao_invalida' using errcode = 'P0001';
  end if;
  return jsonb_build_object('plantao_id', p_plantao_id, 'negociacao_id', v_negociacao.id);
end;
$$;

create or replace function public.nome_profissional_visivel(p_profissional_id uuid)
returns text
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_nome text;
begin
  if auth.uid() is null then return null; end if;
  if auth.uid() <> p_profissional_id
    and not exists (
      select 1 from public.usuarios
      where id = auth.uid() and tipo = 'familia' and perfil_completo and deletado_em is null
    )
    and not exists (
      select 1 from public.plantoes
      where deletado_em is null
        and profissional_id = p_profissional_id
        and (familia_id = auth.uid() or profissional_id = auth.uid())
    ) then
    return null;
  end if;
  select nome_completo into v_nome
  from public.perfis_profissional p
  join public.usuarios u on u.id = p.usuario_id
  where p.usuario_id = p_profissional_id and u.perfil_completo and u.deletado_em is null;
  return v_nome;
end;
$$;

revoke all on function public.plantao_profissional_elegivel(uuid) from public, anon, authenticated;
revoke all on function public.plantao_tem_conflito_agenda(uuid, timestamptz, timestamptz, uuid)
  from public, anon, authenticated;
revoke all on function public.criar_meu_plantao(
  uuid, uuid, varchar, varchar, timestamptz, timestamptz, numeric, boolean
) from public, anon;
revoke all on function public.transicionar_meu_plantao(uuid, varchar, uuid, text)
  from public, anon;
revoke all on function public.negociar_meu_plantao(uuid, varchar, uuid, numeric, text)
  from public, anon;
revoke all on function public.nome_profissional_visivel(uuid) from public, anon;

grant execute on function public.criar_meu_plantao(
  uuid, uuid, varchar, varchar, timestamptz, timestamptz, numeric, boolean
) to authenticated;
grant execute on function public.transicionar_meu_plantao(uuid, varchar, uuid, text)
  to authenticated;
grant execute on function public.negociar_meu_plantao(uuid, varchar, uuid, numeric, text)
  to authenticated;
grant execute on function public.nome_profissional_visivel(uuid) to authenticated;
