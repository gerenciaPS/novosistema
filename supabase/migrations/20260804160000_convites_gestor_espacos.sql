-- O gestor preenche uma necessidade existente criando um convite no fluxo contratual normal.

create function public.listar_espacos_semana_gestao(p_inicio date)
returns table (
  id uuid, paciente_id uuid, paciente_nome varchar, pagador_id uuid,
  inicio timestamptz, fim timestamptz, data_local date, turno varchar,
  status varchar, disponivel boolean
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    e.id, e.paciente_id, p.nome_completo, a.pagador_escala_id,
    e.inicio, e.fim, (e.inicio at time zone 'America/Sao_Paulo')::date,
    case when e.tipo_turno = 'noturno_12h' then 'noturno'::varchar else 'diurno'::varchar end,
    e.status,
    e.status = 'vago' and not exists (
      select 1 from public.plantoes pl
      where pl.espaco_escala_id = e.id and pl.deletado_em is null
        and pl.status not in ('cancelado', 'recusado', 'expirado', 'sem_acordo')
    )
  from public.espacos_escala e
  join public.escalas_assistencia a on a.id = e.escala_id
  join public.pacientes p on p.id = e.paciente_id
  join public.usuarios ator on ator.id = auth.uid()
  where ator.tipo in ('gestor_escala', 'admin')
    and (e.inicio at time zone 'America/Sao_Paulo')::date >= p_inicio
    and (e.inicio at time zone 'America/Sao_Paulo')::date < p_inicio + 7
    and (
      ator.tipo = 'admin'
      or exists (
        select 1 from public.vinculos_gestor_familia v
        where v.gestor_id = ator.id and v.familia_id = e.familia_id and v.status = 'ativo'
      )
    )
  order by e.inicio, p.nome_completo;
$$;

create function public.criar_convite_gestor_espaco(
  p_espaco_id uuid,
  p_profissional_id uuid,
  p_aceitar_risco_duracao boolean default false
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_ator uuid := auth.uid();
  v_tipo varchar;
  v_espaco public.espacos_escala%rowtype;
  v_escala public.escalas_assistencia%rowtype;
  v_duracao numeric;
  v_valor numeric(10,2);
  v_taxa numeric(10,2);
  v_alerta boolean;
  v_plantao_id uuid;
  v_aceite_id uuid;
begin
  select tipo into v_tipo from public.usuarios
  where id = v_ator and deletado_em is null;
  if v_tipo not in ('gestor_escala', 'admin') then
    raise exception 'gestor_nao_autorizado' using errcode = '42501';
  end if;

  select * into v_espaco from public.espacos_escala
  where id = p_espaco_id for update;
  if v_espaco.id is null then
    raise exception 'espaco_nao_encontrado' using errcode = 'P0002';
  end if;
  select * into v_escala from public.escalas_assistencia where id = v_espaco.escala_id;
  if v_tipo = 'gestor_escala' and not exists (
    select 1 from public.vinculos_gestor_familia v
    where v.gestor_id = v_ator and v.familia_id = v_espaco.familia_id and v.status = 'ativo'
  ) then
    raise exception 'gestor_sem_vinculo_familia' using errcode = '42501';
  end if;
  if v_espaco.status <> 'vago' or exists (
    select 1 from public.plantoes pl
    where pl.espaco_escala_id = p_espaco_id and pl.deletado_em is null
      and pl.status not in ('cancelado', 'recusado', 'expirado', 'sem_acordo')
  ) then
    raise exception 'espaco_indisponivel' using errcode = 'P0001';
  end if;
  if not public.plantao_profissional_elegivel(p_profissional_id) then
    raise exception 'profissional_nao_encontrado' using errcode = 'P0002';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_profissional_id::text, 0));
  if public.plantao_tem_conflito_agenda(p_profissional_id, v_espaco.inicio, v_espaco.fim) then
    raise exception 'conflito_agenda' using errcode = 'P0001';
  end if;
  v_duracao := extract(epoch from (v_espaco.fim - v_espaco.inicio)) / 3600;
  v_alerta := v_duracao > 12;
  if v_alerta and not p_aceitar_risco_duracao then
    raise exception 'risco_duracao_nao_aceito' using errcode = 'P0001';
  end if;
  v_valor := v_espaco.valor_estimado;
  v_taxa := round(v_valor * 0.15, 2);

  insert into public.plantoes (
    familia_id, paciente_id, profissional_id, tipo_solicitacao, modo_escala,
    status, inicio, fim, valor_bruto, taxa_plataforma, valor_liquido,
    alerta_trabalhista, espaco_escala_id, pagador_escala_id
  ) values (
    v_espaco.familia_id, v_espaco.paciente_id, p_profissional_id,
    'convite_direto', 'customizada', 'convite_enviado', v_espaco.inicio, v_espaco.fim,
    v_valor, v_taxa, v_valor - v_taxa, v_alerta, v_espaco.id, v_escala.pagador_escala_id
  ) returning id into v_plantao_id;

  if v_alerta then
    insert into public.aceites_risco_trabalhista (plantao_id, familia_id, motivo, detalhes)
    values (
      v_plantao_id, v_espaco.familia_id, 'duracao_maior_12h',
      jsonb_build_object('duracaoHoras', v_duracao, 'confirmadoPorGestor', v_ator)
    ) returning id into v_aceite_id;
    update public.plantoes set aceite_risco_id = v_aceite_id where id = v_plantao_id;
  end if;

  insert into public.convites_plantao (plantao_id, profissional_id, status)
  values (v_plantao_id, p_profissional_id, 'enviado');
  insert into public.notificacoes (usuario_id, plantao_id, tipo, titulo, mensagem)
  values (
    p_profissional_id, v_plantao_id, 'convite_enviado', 'Convite de plantao recebido',
    'Um gestor de escala enviou um convite de plantao para voce.'
  );
  return v_plantao_id;
end;
$$;

revoke all on function public.listar_espacos_semana_gestao(date),
  public.criar_convite_gestor_espaco(uuid, uuid, boolean)
from public, anon;
grant execute on function public.listar_espacos_semana_gestao(date),
  public.criar_convite_gestor_espaco(uuid, uuid, boolean)
to authenticated;
