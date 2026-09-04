-- Calendario: exclusividade de coberturas, revezamento 12x36 e substituicao guiada por 24h.

create table public.escala_participantes (
  id uuid primary key default gen_random_uuid(),
  escala_id uuid not null references public.escalas_assistencia(id) on delete cascade,
  profissional_id uuid not null references public.usuarios(id),
  tipo_turno varchar(30) not null check (tipo_turno in ('diurno_12h', 'noturno_12h')),
  posicao smallint not null check (posicao between 1 and 2),
  inicio_vigencia date not null,
  fim_vigencia date,
  status varchar(20) not null default 'ativo' check (status in ('ativo', 'encerrado')),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  constraint escala_participantes_vigencia_valida check (
    fim_vigencia is null or fim_vigencia >= inicio_vigencia
  )
);

create unique index escala_participantes_posicao_ativa_idx
on public.escala_participantes (escala_id, tipo_turno, posicao)
where status = 'ativo';

create unique index escala_participantes_profissional_ativo_idx
on public.escala_participantes (escala_id, tipo_turno, profissional_id)
where status = 'ativo';

create table public.preferencias_calendario (
  familia_id uuid primary key references public.usuarios(id) on delete cascade,
  exibir_valores varchar(20) not null default 'sob_demanda'
    check (exibir_valores in ('sempre', 'sob_demanda')),
  atualizado_em timestamptz not null default now()
);

create table public.operacoes_escala (
  id uuid primary key default gen_random_uuid(),
  familia_id uuid not null references public.usuarios(id),
  paciente_id uuid not null references public.pacientes(id),
  tipo varchar(40) not null check (tipo in ('substituir_por_24h', 'combinar_12x36')),
  escala_resultante_id uuid references public.escalas_assistencia(id),
  escalas_afetadas uuid[] not null default '{}',
  resumo_impacto jsonb not null default '{}'::jsonb,
  criado_em timestamptz not null default now()
);

create trigger escala_participantes_atualizar_timestamp
before update on public.escala_participantes
for each row execute function public.atualizar_timestamp();

create trigger preferencias_calendario_atualizar_timestamp
before update on public.preferencias_calendario
for each row execute function public.atualizar_timestamp();

alter table public.escala_participantes enable row level security;
alter table public.preferencias_calendario enable row level security;
alter table public.operacoes_escala enable row level security;

create policy escala_participantes_familia_select
on public.escala_participantes for select to authenticated
using (exists (
  select 1 from public.escalas_assistencia e
  where e.id = escala_participantes.escala_id and e.familia_id = (select auth.uid())
));

create policy preferencias_calendario_propria
on public.preferencias_calendario for all to authenticated
using (familia_id = (select auth.uid()))
with check (familia_id = (select auth.uid()));

create policy operacoes_escala_familia_select
on public.operacoes_escala for select to authenticated
using (familia_id = (select auth.uid()));

revoke all on public.escala_participantes, public.preferencias_calendario,
  public.operacoes_escala from public, anon, authenticated;
grant select on public.escala_participantes, public.operacoes_escala to authenticated;
grant select, insert, update on public.preferencias_calendario to authenticated;
grant all on public.escala_participantes, public.preferencias_calendario,
  public.operacoes_escala to service_role;

create function public.validar_exclusividade_cobertura_24h()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if new.status <> 'ativa' then
    return new;
  end if;

  perform pg_advisory_xact_lock(hashtextextended(new.paciente_id::text, 240024));

  if new.tipo = 'vinte_quatro_horas' and exists (
    select 1 from public.escalas_assistencia e
    where e.paciente_id = new.paciente_id
      and e.status = 'ativa'
      and e.id is distinct from new.id
      and daterange(e.data_inicio, coalesce(e.data_fim + 1, 'infinity'::date), '[)')
          && daterange(new.data_inicio, coalesce(new.data_fim + 1, 'infinity'::date), '[)')
  ) then
    raise exception 'substituicao_24h_nao_confirmada' using errcode = 'P0001';
  end if;

  if new.tipo <> 'vinte_quatro_horas' and exists (
    select 1 from public.escalas_assistencia e
    where e.paciente_id = new.paciente_id
      and e.status = 'ativa'
      and e.tipo = 'vinte_quatro_horas'
      and e.id is distinct from new.id
      and daterange(e.data_inicio, coalesce(e.data_fim + 1, 'infinity'::date), '[)')
          && daterange(new.data_inicio, coalesce(new.data_fim + 1, 'infinity'::date), '[)')
  ) then
    raise exception 'cobertura_24h_ativa' using errcode = 'P0001';
  end if;

  return new;
end;
$$;

create trigger escalas_assistencia_validar_24h
before insert or update of paciente_id, tipo, data_inicio, data_fim, status
on public.escalas_assistencia
for each row execute function public.validar_exclusividade_cobertura_24h();

create function public.criar_escala_assistencia_substituindo(
  p_paciente_id uuid,
  p_nome varchar,
  p_tipo varchar,
  p_data_inicio date,
  p_data_fim date,
  p_configuracao jsonb,
  p_ocorrencias jsonb,
  p_escalas_substituir uuid[] default '{}'
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_familia_id uuid := auth.uid();
  v_conflitos uuid[];
  v_escala_id uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_paciente_id::text, 240024));

  if p_tipo <> 'vinte_quatro_horas' then
    if cardinality(p_escalas_substituir) > 0 then
      raise exception 'substituicao_24h_invalida' using errcode = 'P0001';
    end if;
    return public.criar_escala_assistencia(
      p_paciente_id, p_nome, p_tipo, p_data_inicio, p_data_fim, p_configuracao, p_ocorrencias
    );
  end if;

  select coalesce(array_agg(e.id order by e.id), '{}') into v_conflitos
  from public.escalas_assistencia e
  where e.paciente_id = p_paciente_id
    and e.familia_id = v_familia_id
    and e.status = 'ativa'
    and daterange(e.data_inicio, coalesce(e.data_fim + 1, 'infinity'::date), '[)')
        && daterange(p_data_inicio, coalesce(p_data_fim + 1, 'infinity'::date), '[)');

  if v_conflitos <> (
    select coalesce(array_agg(id order by id), '{}') from unnest(p_escalas_substituir) id
  ) then
    raise exception 'confirmacao_substituicao_24h_desatualizada' using errcode = 'P0001';
  end if;

  if exists (
    select 1
    from public.plantoes p
    join public.espacos_escala esp on esp.id = p.espaco_escala_id
    where esp.escala_id = any(v_conflitos)
      and p.deletado_em is null
      and p.status not in ('cancelado', 'recusado', 'expirado', 'sem_acordo')
      and p.fim > now()
  ) then
    raise exception 'substituicao_24h_com_contratos_ativos' using errcode = 'P0001';
  end if;

  delete from public.espacos_escala esp
  where esp.escala_id = any(v_conflitos)
    and esp.inicio >= p_data_inicio::timestamptz;

  update public.escalas_assistencia e set
    status = 'encerrada',
    data_fim = case
      when p_data_inicio > e.data_inicio then least(coalesce(e.data_fim, p_data_inicio - 1), p_data_inicio - 1)
      else e.data_inicio
    end
  where e.id = any(v_conflitos);

  v_escala_id := public.criar_escala_assistencia(
    p_paciente_id, p_nome, p_tipo, p_data_inicio, p_data_fim, p_configuracao, p_ocorrencias
  );

  insert into public.operacoes_escala (
    familia_id, paciente_id, tipo, escala_resultante_id, escalas_afetadas, resumo_impacto
  ) values (
    v_familia_id, p_paciente_id, 'substituir_por_24h', v_escala_id, v_conflitos,
    jsonb_build_object('confirmadoEm', now())
  );

  return v_escala_id;
end;
$$;

create function public.combinar_escala_12x36(
  p_escala_id uuid,
  p_novo_tipo varchar,
  p_nome varchar,
  p_configuracao jsonb,
  p_ocorrencias jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_familia_id uuid := auth.uid();
  v_escala public.escalas_assistencia%rowtype;
  v_ocorrencia record;
  v_alterados integer;
begin
  select * into v_escala from public.escalas_assistencia
  where id = p_escala_id and familia_id = v_familia_id and status = 'ativa'
  for update;

  if not found or not (
    (v_escala.tipo = 'doze_trinta_seis_diurna_um' and p_novo_tipo = 'doze_trinta_seis_diurna_dois')
    or
    (v_escala.tipo = 'doze_trinta_seis_noturna_um' and p_novo_tipo = 'doze_trinta_seis_noturna_dois')
  ) then
    raise exception 'escala_12x36_nao_combinavel' using errcode = 'P0001';
  end if;

  for v_ocorrencia in
    select * from jsonb_to_recordset(p_ocorrencias) as x(
      numero integer, inicio timestamptz, fim timestamptz, tipo_turno varchar,
      status varchar, valor_estimado numeric
    ) where status = 'vago'
  loop
    update public.espacos_escala set
      status = 'vago',
      valor_estimado = v_ocorrencia.valor_estimado
    where escala_id = p_escala_id
      and inicio = v_ocorrencia.inicio
      and fim = v_ocorrencia.fim
      and tipo_turno = v_ocorrencia.tipo_turno
      and status = 'folga_escala';
    get diagnostics v_alterados = row_count;
    if v_alterados <> 1 then
      raise exception 'alternancia_12x36_nao_complementar' using errcode = 'P0001';
    end if;
  end loop;

  update public.escalas_assistencia set
    tipo = p_novo_tipo,
    nome = p_nome,
    configuracao = p_configuracao
  where id = p_escala_id;

  insert into public.operacoes_escala (
    familia_id, paciente_id, tipo, escala_resultante_id, escalas_afetadas, resumo_impacto
  ) values (
    v_familia_id, v_escala.paciente_id, 'combinar_12x36', p_escala_id, array[p_escala_id],
    jsonb_build_object('tipoAnterior', v_escala.tipo, 'tipoNovo', p_novo_tipo)
  );

  return p_escala_id;
end;
$$;

create function public.registrar_participante_escala_confirmado()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_escala_id uuid;
  v_tipo_escala varchar;
  v_tipo_turno varchar;
  v_limite smallint;
  v_posicao smallint;
  v_data_inicio date;
begin
  if new.espaco_escala_id is null or new.profissional_id is null
    or new.status not in ('agendado', 'em_andamento', 'finalizado') then
    return new;
  end if;

  select e.escala_id, a.tipo, e.tipo_turno, a.data_inicio
  into v_escala_id, v_tipo_escala, v_tipo_turno, v_data_inicio
  from public.espacos_escala e
  join public.escalas_assistencia a on a.id = e.escala_id
  where e.id = new.espaco_escala_id;

  if v_tipo_turno not in ('diurno_12h', 'noturno_12h') then
    return new;
  end if;

  v_limite := case
    when v_tipo_escala in ('doze_trinta_seis_diurna_um', 'doze_trinta_seis_noturna_um') then 1
    when v_tipo_escala in (
      'doze_trinta_seis_diurna_dois', 'doze_trinta_seis_noturna_dois', 'vinte_quatro_horas'
    ) then 2
    else null
  end;
  if v_limite is null then return new; end if;

  if exists (
    select 1 from public.escala_participantes ep
    where ep.escala_id = v_escala_id and ep.tipo_turno = v_tipo_turno
      and ep.profissional_id = new.profissional_id and ep.status = 'ativo'
  ) then
    return new;
  end if;

  select pos into v_posicao
  from generate_series(1, v_limite) pos
  where not exists (
    select 1 from public.escala_participantes ep
    where ep.escala_id = v_escala_id and ep.tipo_turno = v_tipo_turno
      and ep.posicao = pos and ep.status = 'ativo'
  )
  order by pos limit 1;

  if v_posicao is null then
    raise exception 'limite_profissionais_escala_atingido' using errcode = 'P0001';
  end if;

  insert into public.escala_participantes (
    escala_id, profissional_id, tipo_turno, posicao, inicio_vigencia
  ) values (
    v_escala_id, new.profissional_id, v_tipo_turno, v_posicao, v_data_inicio
  );
  return new;
end;
$$;

create trigger plantoes_registrar_participante_escala
before insert or update of profissional_id, status, espaco_escala_id
on public.plantoes
for each row execute function public.registrar_participante_escala_confirmado();

revoke all on function public.criar_escala_assistencia_substituindo(
  uuid, varchar, varchar, date, date, jsonb, jsonb, uuid[]
) from public;
revoke all on function public.combinar_escala_12x36(
  uuid, varchar, varchar, jsonb, jsonb
) from public;
grant execute on function public.criar_escala_assistencia_substituindo(
  uuid, varchar, varchar, date, date, jsonb, jsonb, uuid[]
) to authenticated;
grant execute on function public.combinar_escala_12x36(
  uuid, varchar, varchar, jsonb, jsonb
) to authenticated;
