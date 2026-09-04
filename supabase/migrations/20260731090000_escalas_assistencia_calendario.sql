-- Modulo 13: escala planejada separada do plantao contratado.

create table public.escalas_assistencia (
  id uuid primary key default gen_random_uuid(),
  familia_id uuid not null references public.usuarios(id) on delete cascade,
  paciente_id uuid not null references public.pacientes(id) on delete cascade,
  nome varchar(100) not null,
  tipo varchar(50) not null check (tipo in (
    'doze_trinta_seis_diurna_um',
    'doze_trinta_seis_diurna_dois',
    'doze_trinta_seis_noturna_um',
    'doze_trinta_seis_noturna_dois',
    'vinte_quatro_horas',
    'oito_horas_dias_uteis',
    'customizada'
  )),
  data_inicio date not null,
  data_fim date,
  configuracao jsonb not null default '{}'::jsonb,
  status varchar(20) not null default 'ativa' check (status in ('ativa', 'encerrada')),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  constraint escalas_assistencia_periodo_valido check (
    data_fim is null or data_fim >= data_inicio
  )
);

create table public.espacos_escala (
  id uuid primary key default gen_random_uuid(),
  escala_id uuid not null references public.escalas_assistencia(id) on delete cascade,
  familia_id uuid not null references public.usuarios(id) on delete cascade,
  paciente_id uuid not null references public.pacientes(id) on delete cascade,
  numero_ocorrencia integer not null check (numero_ocorrencia > 0),
  inicio timestamptz not null,
  fim timestamptz not null,
  tipo_turno varchar(30) not null check (tipo_turno in (
    'diurno_12h', 'noturno_12h', 'oito_horas', 'customizado'
  )),
  valor_estimado numeric(10,2) not null default 0 check (valor_estimado >= 0),
  status varchar(30) not null default 'vago' check (status in (
    'vago', 'familiar', 'desativado'
  )),
  familiar_nome varchar(120),
  familiar_vinculo varchar(80),
  familiar_telefone varchar(20),
  observacao text not null default '',
  motivo_desativacao text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  constraint espacos_escala_fim_apos_inicio check (fim > inicio),
  constraint espacos_escala_duracao_max check (
    extract(epoch from (fim - inicio)) / 3600 <= 24
  ),
  constraint espacos_escala_familiar_completo check (
    (status = 'familiar' and familiar_nome is not null and familiar_vinculo is not null
      and familiar_telefone is not null)
    or
    (status <> 'familiar')
  ),
  unique (escala_id, numero_ocorrencia)
);

alter table public.plantoes
  add column espaco_escala_id uuid references public.espacos_escala(id) on delete set null;

create unique index plantoes_espaco_ativo_idx
on public.plantoes (espaco_escala_id)
where espaco_escala_id is not null
  and deletado_em is null
  and status not in ('cancelado', 'recusado', 'expirado', 'sem_acordo');

create index escalas_assistencia_paciente_idx
on public.escalas_assistencia (paciente_id, status, data_inicio);

create index espacos_escala_calendario_idx
on public.espacos_escala (paciente_id, inicio, fim);

create trigger escalas_assistencia_atualizar_timestamp
before update on public.escalas_assistencia
for each row execute function public.atualizar_timestamp();

create trigger espacos_escala_atualizar_timestamp
before update on public.espacos_escala
for each row execute function public.atualizar_timestamp();

alter table public.escalas_assistencia enable row level security;
alter table public.espacos_escala enable row level security;

create policy escalas_assistencia_familia_select
on public.escalas_assistencia for select to authenticated
using (familia_id = (select auth.uid()));

create policy espacos_escala_familia_select
on public.espacos_escala for select to authenticated
using (familia_id = (select auth.uid()));

revoke all on public.escalas_assistencia from anon, authenticated;
revoke all on public.espacos_escala from anon, authenticated;
grant select on public.escalas_assistencia to authenticated;
grant select on public.espacos_escala to authenticated;

create function public.criar_escala_assistencia(
  p_paciente_id uuid,
  p_nome varchar,
  p_tipo varchar,
  p_data_inicio date,
  p_data_fim date,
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
  v_escala_id uuid;
  v_quantidade integer;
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
  if jsonb_typeof(p_ocorrencias) <> 'array' then
    raise exception 'ocorrencias_invalidas' using errcode = 'P0001';
  end if;
  v_quantidade := jsonb_array_length(p_ocorrencias);
  if v_quantidade < 1 or v_quantidade > 800 then
    raise exception 'quantidade_ocorrencias_invalida' using errcode = 'P0001';
  end if;

  insert into public.escalas_assistencia (
    familia_id, paciente_id, nome, tipo, data_inicio, data_fim, configuracao
  ) values (
    v_familia_id, p_paciente_id, p_nome, p_tipo, p_data_inicio, p_data_fim,
    coalesce(p_configuracao, '{}'::jsonb)
  ) returning id into v_escala_id;

  insert into public.espacos_escala (
    escala_id, familia_id, paciente_id, numero_ocorrencia, inicio, fim, tipo_turno,
    valor_estimado
  )
  select
    v_escala_id,
    v_familia_id,
    p_paciente_id,
    ocorrencia.numero,
    ocorrencia.inicio,
    ocorrencia.fim,
    ocorrencia.tipo_turno,
    ocorrencia.valor_estimado
  from jsonb_to_recordset(p_ocorrencias) as ocorrencia(
    numero integer,
    inicio timestamptz,
    fim timestamptz,
    tipo_turno varchar,
    valor_estimado numeric
  );

  return v_escala_id;
end;
$$;

create function public.escalar_familiar_espaco(
  p_espaco_id uuid,
  p_nome varchar,
  p_vinculo varchar,
  p_telefone varchar,
  p_observacao text default ''
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_familia_id uuid := auth.uid();
  v_espaco public.espacos_escala%rowtype;
begin
  select * into v_espaco from public.espacos_escala
  where id = p_espaco_id for update;
  if not found or v_espaco.familia_id <> v_familia_id then
    raise exception 'espaco_nao_encontrado' using errcode = 'P0002';
  end if;
  if v_espaco.status <> 'vago' or exists (
    select 1 from public.plantoes
    where espaco_escala_id = p_espaco_id and deletado_em is null
      and status not in ('cancelado', 'recusado', 'expirado', 'sem_acordo')
  ) then
    raise exception 'espaco_indisponivel' using errcode = 'P0001';
  end if;
  update public.espacos_escala set
    status = 'familiar',
    familiar_nome = p_nome,
    familiar_vinculo = p_vinculo,
    familiar_telefone = p_telefone,
    observacao = coalesce(p_observacao, '')
  where id = p_espaco_id;
  return p_espaco_id;
end;
$$;

create function public.atualizar_espaco_escala(
  p_espaco_id uuid,
  p_acao varchar,
  p_texto text default null
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_familia_id uuid := auth.uid();
  v_espaco public.espacos_escala%rowtype;
begin
  select * into v_espaco from public.espacos_escala
  where id = p_espaco_id for update;
  if not found or v_espaco.familia_id <> v_familia_id then
    raise exception 'espaco_nao_encontrado' using errcode = 'P0002';
  end if;

  if p_acao = 'observacao' then
    update public.espacos_escala set observacao = coalesce(p_texto, '') where id = p_espaco_id;
  elsif p_acao = 'remover_familiar' then
    if v_espaco.status <> 'familiar' then
      raise exception 'espaco_nao_familiar' using errcode = 'P0001';
    end if;
    update public.espacos_escala set
      status = 'vago', familiar_nome = null, familiar_vinculo = null,
      familiar_telefone = null
    where id = p_espaco_id;
  elsif p_acao = 'desativar' then
    if length(trim(coalesce(p_texto, ''))) < 3 then
      raise exception 'motivo_desativacao_obrigatorio' using errcode = 'P0001';
    end if;
    if exists (
      select 1 from public.plantoes
      where espaco_escala_id = p_espaco_id and deletado_em is null
        and status not in ('cancelado', 'recusado', 'expirado', 'sem_acordo')
    ) then
      raise exception 'espaco_com_profissional' using errcode = 'P0001';
    end if;
    update public.espacos_escala set
      status = 'desativado', motivo_desativacao = p_texto,
      familiar_nome = null, familiar_vinculo = null, familiar_telefone = null
    where id = p_espaco_id;
  elsif p_acao = 'reativar' then
    if v_espaco.status <> 'desativado' then
      raise exception 'espaco_nao_desativado' using errcode = 'P0001';
    end if;
    update public.espacos_escala set status = 'vago', motivo_desativacao = null
    where id = p_espaco_id;
  else
    raise exception 'acao_espaco_invalida' using errcode = 'P0001';
  end if;
  return p_espaco_id;
end;
$$;

create function public.criar_plantao_para_espaco(
  p_espaco_id uuid,
  p_profissional_id uuid,
  p_tipo_solicitacao varchar,
  p_modo_escala varchar,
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
  v_espaco public.espacos_escala%rowtype;
  v_plantao_id uuid;
begin
  select * into v_espaco from public.espacos_escala
  where id = p_espaco_id for update;
  if not found or v_espaco.familia_id <> v_familia_id then
    raise exception 'espaco_nao_encontrado' using errcode = 'P0002';
  end if;
  if v_espaco.status <> 'vago' or exists (
    select 1 from public.plantoes
    where espaco_escala_id = p_espaco_id and deletado_em is null
      and status not in ('cancelado', 'recusado', 'expirado', 'sem_acordo')
  ) then
    raise exception 'espaco_indisponivel' using errcode = 'P0001';
  end if;

  v_plantao_id := public.criar_meu_plantao(
    v_espaco.paciente_id,
    p_profissional_id,
    p_tipo_solicitacao,
    p_modo_escala,
    v_espaco.inicio,
    v_espaco.fim,
    p_valor_bruto,
    p_aceitar_risco_trabalhista
  );
  update public.plantoes set espaco_escala_id = p_espaco_id where id = v_plantao_id;
  return v_plantao_id;
end;
$$;

revoke all on function public.criar_escala_assistencia(
  uuid, varchar, varchar, date, date, jsonb, jsonb
) from public;
revoke all on function public.escalar_familiar_espaco(
  uuid, varchar, varchar, varchar, text
) from public;
revoke all on function public.atualizar_espaco_escala(uuid, varchar, text) from public;
revoke all on function public.criar_plantao_para_espaco(
  uuid, uuid, varchar, varchar, numeric, boolean
) from public;

grant execute on function public.criar_escala_assistencia(
  uuid, varchar, varchar, date, date, jsonb, jsonb
) to authenticated;
grant execute on function public.escalar_familiar_espaco(
  uuid, varchar, varchar, varchar, text
) to authenticated;
grant execute on function public.atualizar_espaco_escala(uuid, varchar, text) to authenticated;
grant execute on function public.criar_plantao_para_espaco(
  uuid, uuid, varchar, varchar, numeric, boolean
) to authenticated;
