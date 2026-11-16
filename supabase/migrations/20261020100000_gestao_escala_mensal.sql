-- Fase 1: gestao mensal de escalas por casa, sem duplicar o ciclo contratual de plantoes.

alter table public.perfis_gestor_escala
  add column if not exists cargo varchar(40) not null default 'gestor_escala'
  check (cargo in ('gestor_escala', 'supervisora_enfermagem'));

create table public.vinculos_gestor_paciente (
  id uuid primary key default gen_random_uuid(),
  gestor_id uuid not null references public.usuarios(id) on delete cascade,
  paciente_id uuid not null references public.pacientes(id) on delete cascade,
  estabelecido_por uuid not null references public.usuarios(id),
  status varchar(20) not null default 'ativo' check (status in ('ativo', 'revogado')),
  criado_em timestamptz not null default now(),
  revogado_em timestamptz,
  unique (gestor_id, paciente_id)
);

insert into public.vinculos_gestor_paciente (gestor_id, paciente_id, estabelecido_por)
select v.gestor_id, p.id, v.estabelecido_por
from public.vinculos_gestor_familia v
join public.pacientes p on p.familia_id = v.familia_id and p.deletado_em is null
where v.status = 'ativo'
on conflict (gestor_id, paciente_id) do nothing;

create table public.configuracoes_casa_escala (
  id uuid primary key default gen_random_uuid(),
  paciente_id uuid not null unique references public.pacientes(id) on delete cascade,
  familia_id uuid not null references public.usuarios(id) on delete cascade,
  modalidade varchar(30) not null check (
    modalidade in ('vinte_quatro_horas', 'somente_dia', 'somente_noite', 'dias_especificos')
  ),
  dias_semana smallint[] not null default array[0,1,2,3,4,5,6]::smallint[],
  horario_dia_inicio time not null default '07:00',
  horario_dia_fim time not null default '19:00',
  horario_noite_inicio time not null default '19:00',
  horario_noite_fim time not null default '07:00',
  valor_padrao numeric(10,2) not null default 0 check (valor_padrao >= 0),
  pagador_padrao_id uuid references public.pagadores_escala(id),
  ativo boolean not null default true,
  criado_por uuid not null references public.usuarios(id),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  constraint configuracoes_casa_dias_validos check (
    cardinality(dias_semana) > 0
    and dias_semana <@ array[0,1,2,3,4,5,6]::smallint[]
  )
);

create table public.competencias_escala (
  id uuid primary key default gen_random_uuid(),
  paciente_id uuid not null references public.pacientes(id) on delete cascade,
  familia_id uuid not null references public.usuarios(id) on delete cascade,
  configuracao_id uuid not null references public.configuracoes_casa_escala(id),
  escala_assistencia_id uuid references public.escalas_assistencia(id),
  mes date not null check (extract(day from mes) = 1),
  status varchar(20) not null default 'rascunho' check (
    status in ('rascunho', 'publicada', 'encerrada')
  ),
  configuracao_snapshot jsonb not null default '{}'::jsonb,
  gerado_por uuid not null references public.usuarios(id),
  publicado_por uuid references public.usuarios(id),
  publicado_em timestamptz,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (paciente_id, mes)
);

alter table public.espacos_escala
  add column if not exists competencia_id uuid references public.competencias_escala(id) on delete set null,
  add column if not exists origem varchar(20) not null default 'padrao'
    check (origem in ('padrao', 'extra'));

create table public.condicoes_operacionais_plantao (
  plantao_id uuid primary key references public.plantoes(id) on delete cascade,
  competencia_id uuid not null references public.competencias_escala(id) on delete cascade,
  espaco_id uuid not null references public.espacos_escala(id) on delete cascade,
  quem_paga varchar(20) not null check (quem_paga in ('empresa', 'familia')),
  destinatario_nota varchar(20) not null check (destinatario_nota in ('empresa', 'familia')),
  transporte_tipo varchar(30) not null default 'nao_se_aplica' check (
    transporte_tipo in (
      'nao_se_aplica', 'uber_empresa', 'uber_familia', 'ja_pago', 'reembolsar'
    )
  ),
  transporte_valor numeric(10,2) not null default 0 check (transporte_valor >= 0),
  observacoes text not null default '' check (length(observacoes) <= 2000),
  resultado_operacional varchar(20) check (resultado_operacional in ('realizado', 'falta')),
  criado_por uuid not null references public.usuarios(id),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create table public.confirmacoes_risco_gestao (
  id uuid primary key default gen_random_uuid(),
  plantao_id uuid not null references public.plantoes(id) on delete cascade,
  tipo varchar(40) not null check (tipo in ('limite_mei_projetado', 'duracao', 'conflito')),
  detalhes jsonb not null default '{}'::jsonb,
  confirmado_por uuid not null references public.usuarios(id),
  confirmado_em timestamptz not null default now(),
  unique (plantao_id, tipo)
);

alter table public.escala_auditoria
  alter column plantao_id drop not null,
  add column if not exists espaco_id uuid references public.espacos_escala(id) on delete set null,
  add column if not exists competencia_id uuid references public.competencias_escala(id) on delete set null,
  add column if not exists motivo_codigo varchar(60),
  add column if not exists motivo_texto text,
  add column if not exists campos_alterados jsonb not null default '[]'::jsonb,
  add column if not exists origem varchar(30) not null default 'sistema';

alter table public.escala_auditoria drop constraint if exists escala_auditoria_acao_check;
alter table public.escala_auditoria add constraint escala_auditoria_acao_check check (
  acao in ('criado', 'editado', 'excluido', 'publicado', 'cancelado', 'extra_criado')
);

create index vinculos_gestor_paciente_ativos_idx
on public.vinculos_gestor_paciente (gestor_id, paciente_id) where status = 'ativo';
create index competencias_escala_mes_idx
on public.competencias_escala (mes, paciente_id, status);
create index espacos_escala_competencia_idx
on public.espacos_escala (competencia_id, inicio);
create index condicoes_operacionais_competencia_idx
on public.condicoes_operacionais_plantao (competencia_id, espaco_id);

create trigger configuracoes_casa_atualizar_timestamp
before update on public.configuracoes_casa_escala
for each row execute function public.atualizar_timestamp();
create trigger competencias_escala_atualizar_timestamp
before update on public.competencias_escala
for each row execute function public.atualizar_timestamp();
create trigger condicoes_operacionais_atualizar_timestamp
before update on public.condicoes_operacionais_plantao
for each row execute function public.atualizar_timestamp();

create or replace function public.usuario_pode_gerir_paciente(p_usuario_id uuid, p_paciente_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.usuarios u
    join public.pacientes p on p.id = p_paciente_id and p.deletado_em is null
    where u.id = p_usuario_id and u.deletado_em is null and (
      u.tipo = 'admin'
      or (u.tipo = 'familia' and p.familia_id = u.id)
      or (
        u.tipo = 'gestor_escala' and exists (
          select 1 from public.vinculos_gestor_paciente v
          where v.gestor_id = u.id and v.paciente_id = p.id and v.status = 'ativo'
        )
      )
    )
  );
$$;

alter table public.vinculos_gestor_paciente enable row level security;
alter table public.configuracoes_casa_escala enable row level security;
alter table public.competencias_escala enable row level security;
alter table public.condicoes_operacionais_plantao enable row level security;
alter table public.confirmacoes_risco_gestao enable row level security;

create policy vinculos_gestor_paciente_select on public.vinculos_gestor_paciente
for select to authenticated using (
  gestor_id = (select auth.uid())
  or exists (select 1 from public.usuarios u where u.id = (select auth.uid()) and u.tipo = 'admin')
);
create policy configuracoes_casa_select on public.configuracoes_casa_escala
for select to authenticated using (public.usuario_pode_gerir_paciente((select auth.uid()), paciente_id));
create policy competencias_escala_select on public.competencias_escala
for select to authenticated using (public.usuario_pode_gerir_paciente((select auth.uid()), paciente_id));
create policy condicoes_operacionais_select on public.condicoes_operacionais_plantao
for select to authenticated using (
  exists (
    select 1 from public.espacos_escala e
    where e.id = espaco_id
      and public.usuario_pode_gerir_paciente((select auth.uid()), e.paciente_id)
  )
  or exists (
    select 1 from public.plantoes p
    where p.id = plantao_id and p.profissional_id = (select auth.uid())
  )
);
create policy confirmacoes_risco_select on public.confirmacoes_risco_gestao
for select to authenticated using (
  exists (
    select 1 from public.plantoes p
    where p.id = plantao_id
      and public.usuario_pode_gerir_paciente((select auth.uid()), p.paciente_id)
  )
);

revoke all on public.vinculos_gestor_paciente, public.configuracoes_casa_escala,
  public.competencias_escala, public.condicoes_operacionais_plantao,
  public.confirmacoes_risco_gestao from public, anon, authenticated;
grant select on public.vinculos_gestor_paciente, public.configuracoes_casa_escala,
  public.competencias_escala, public.condicoes_operacionais_plantao,
  public.confirmacoes_risco_gestao to authenticated;
grant all on public.vinculos_gestor_paciente, public.configuracoes_casa_escala,
  public.competencias_escala, public.condicoes_operacionais_plantao,
  public.confirmacoes_risco_gestao to service_role;

create or replace function public.listar_casas_gestao_mensal()
returns table (
  paciente_id uuid, paciente_nome varchar, familia_id uuid, configuracao_id uuid,
  modalidade varchar, dias_semana smallint[], horario_dia_inicio time,
  horario_dia_fim time, horario_noite_inicio time, horario_noite_fim time,
  valor_padrao numeric, pagador_padrao_id uuid
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select p.id, p.nome_completo, p.familia_id, c.id, c.modalidade, c.dias_semana,
    c.horario_dia_inicio, c.horario_dia_fim, c.horario_noite_inicio,
    c.horario_noite_fim, c.valor_padrao, c.pagador_padrao_id
  from public.pacientes p
  left join public.configuracoes_casa_escala c on c.paciente_id = p.id and c.ativo
  where p.deletado_em is null
    and public.usuario_pode_gerir_paciente(auth.uid(), p.id)
  order by p.nome_completo;
$$;

create or replace function public.salvar_configuracao_casa_gestao(
  p_paciente_id uuid,
  p_modalidade varchar,
  p_dias_semana smallint[],
  p_horario_dia_inicio time,
  p_horario_dia_fim time,
  p_horario_noite_inicio time,
  p_horario_noite_fim time,
  p_valor_padrao numeric,
  p_pagador_padrao_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_id uuid;
  v_familia_id uuid;
begin
  if not public.usuario_pode_gerir_paciente(auth.uid(), p_paciente_id) then
    raise exception 'casa_nao_autorizada' using errcode = '42501';
  end if;
  select familia_id into v_familia_id from public.pacientes where id = p_paciente_id;
  if p_modalidade not in ('vinte_quatro_horas', 'somente_dia', 'somente_noite', 'dias_especificos')
    or p_valor_padrao < 0 or cardinality(p_dias_semana) = 0
    or not (p_dias_semana <@ array[0,1,2,3,4,5,6]::smallint[]) then
    raise exception 'configuracao_casa_invalida' using errcode = 'P0001';
  end if;
  if p_pagador_padrao_id is not null and not exists (
    select 1 from public.pagadores_escala pg
    where pg.id = p_pagador_padrao_id and pg.status = 'ativo'
      and (pg.familia_id is null or pg.familia_id = v_familia_id)
  ) then
    raise exception 'pagador_invalido' using errcode = 'P0001';
  end if;
  insert into public.configuracoes_casa_escala (
    paciente_id, familia_id, modalidade, dias_semana, horario_dia_inicio,
    horario_dia_fim, horario_noite_inicio, horario_noite_fim, valor_padrao,
    pagador_padrao_id, criado_por
  ) values (
    p_paciente_id, v_familia_id, p_modalidade, p_dias_semana,
    p_horario_dia_inicio, p_horario_dia_fim, p_horario_noite_inicio,
    p_horario_noite_fim, p_valor_padrao, p_pagador_padrao_id, auth.uid()
  ) on conflict (paciente_id) do update set
    modalidade = excluded.modalidade,
    dias_semana = excluded.dias_semana,
    horario_dia_inicio = excluded.horario_dia_inicio,
    horario_dia_fim = excluded.horario_dia_fim,
    horario_noite_inicio = excluded.horario_noite_inicio,
    horario_noite_fim = excluded.horario_noite_fim,
    valor_padrao = excluded.valor_padrao,
    pagador_padrao_id = excluded.pagador_padrao_id,
    ativo = true
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.gerar_competencia_escala_gestao(
  p_paciente_id uuid,
  p_mes date
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_config public.configuracoes_casa_escala%rowtype;
  v_competencia_id uuid;
  v_escala_id uuid;
  v_familia_id uuid;
  v_fim_mes date;
begin
  if extract(day from p_mes) <> 1 then
    raise exception 'mes_invalido' using errcode = 'P0001';
  end if;
  if not public.usuario_pode_gerir_paciente(auth.uid(), p_paciente_id) then
    raise exception 'casa_nao_autorizada' using errcode = '42501';
  end if;
  select * into v_config from public.configuracoes_casa_escala
  where paciente_id = p_paciente_id and ativo for update;
  if not found then
    raise exception 'configuracao_casa_nao_encontrada' using errcode = 'P0002';
  end if;
  select id into v_competencia_id from public.competencias_escala
  where paciente_id = p_paciente_id and mes = p_mes;
  if v_competencia_id is not null then return v_competencia_id; end if;

  v_familia_id := v_config.familia_id;
  v_fim_mes := (p_mes + interval '1 month - 1 day')::date;
  insert into public.escalas_assistencia (
    familia_id, paciente_id, nome, tipo, data_inicio, data_fim, configuracao,
    status, pagador_escala_id
  ) values (
    v_familia_id, p_paciente_id, 'Gestão mensal ' || to_char(p_mes, 'MM/YYYY'),
    case when v_config.modalidade = 'vinte_quatro_horas' then 'vinte_quatro_horas'
      else 'customizada' end,
    p_mes, v_fim_mes,
    jsonb_build_object('origem', 'gestao_mensal', 'modalidade', v_config.modalidade),
    'ativa', v_config.pagador_padrao_id
  ) returning id into v_escala_id;

  insert into public.competencias_escala (
    paciente_id, familia_id, configuracao_id, escala_assistencia_id, mes,
    configuracao_snapshot, gerado_por
  ) values (
    p_paciente_id, v_familia_id, v_config.id, v_escala_id, p_mes,
    to_jsonb(v_config), auth.uid()
  ) returning id into v_competencia_id;

  with dias as (
    select dia::date as dia
    from generate_series(p_mes, v_fim_mes, interval '1 day') dia
    where extract(dow from dia)::smallint = any(v_config.dias_semana)
  ), turnos as (
    select dia, 'diurno_12h'::varchar as tipo_turno,
      ((dia + v_config.horario_dia_inicio)::timestamp at time zone 'America/Sao_Paulo') as inicio,
      (((dia + case when v_config.horario_dia_fim <= v_config.horario_dia_inicio
        then 1 else 0 end) + v_config.horario_dia_fim)::timestamp at time zone 'America/Sao_Paulo') as fim
    from dias where v_config.modalidade in ('vinte_quatro_horas', 'somente_dia', 'dias_especificos')
    union all
    select dia, 'noturno_12h'::varchar,
      ((dia + v_config.horario_noite_inicio)::timestamp at time zone 'America/Sao_Paulo'),
      (((dia + case when v_config.horario_noite_fim <= v_config.horario_noite_inicio
        then 1 else 0 end) + v_config.horario_noite_fim)::timestamp at time zone 'America/Sao_Paulo')
    from dias where v_config.modalidade in ('vinte_quatro_horas', 'somente_noite')
  )
  insert into public.espacos_escala (
    escala_id, familia_id, paciente_id, numero_ocorrencia, inicio, fim,
    tipo_turno, valor_estimado, status, competencia_id, origem
  )
  select v_escala_id, v_familia_id, p_paciente_id,
    row_number() over (order by inicio, tipo_turno), inicio, fim, tipo_turno,
    v_config.valor_padrao, 'vago', v_competencia_id, 'padrao'
  from turnos;
  return v_competencia_id;
end;
$$;

create or replace function public.publicar_competencia_escala_gestao(p_competencia_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v_competencia public.competencias_escala%rowtype;
begin
  select * into v_competencia from public.competencias_escala
  where id = p_competencia_id for update;
  if not found then raise exception 'competencia_nao_encontrada' using errcode = 'P0002'; end if;
  if not public.usuario_pode_gerir_paciente(auth.uid(), v_competencia.paciente_id) then
    raise exception 'competencia_nao_autorizada' using errcode = '42501';
  end if;
  update public.competencias_escala set status = 'publicada', publicado_por = auth.uid(),
    publicado_em = coalesce(publicado_em, now()) where id = p_competencia_id;
  insert into public.escala_auditoria (
    familia_id, ator_id, acao, competencia_id, motivo_codigo, origem, estado_novo
  ) values (
    v_competencia.familia_id, auth.uid(), 'publicado', p_competencia_id,
    'publicacao_inicial', 'gestao_mensal', jsonb_build_object('status', 'publicada')
  );
  return p_competencia_id;
end;
$$;

create or replace function public.criar_espaco_extra_gestao(
  p_competencia_id uuid,
  p_inicio timestamptz,
  p_fim timestamptz,
  p_valor numeric,
  p_motivo_codigo varchar default null,
  p_motivo_texto text default null
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_competencia public.competencias_escala%rowtype;
  v_espaco_id uuid;
  v_numero integer;
begin
  select * into v_competencia from public.competencias_escala
  where id = p_competencia_id for update;
  if not found or not public.usuario_pode_gerir_paciente(auth.uid(), v_competencia.paciente_id) then
    raise exception 'competencia_nao_autorizada' using errcode = '42501';
  end if;
  if p_fim <= p_inicio or extract(epoch from (p_fim - p_inicio))/3600 > 24 or p_valor < 0 then
    raise exception 'plantao_extra_invalido' using errcode = 'P0001';
  end if;
  if v_competencia.status = 'publicada'
    and length(trim(coalesce(p_motivo_codigo, '') || coalesce(p_motivo_texto, ''))) < 3 then
    raise exception 'motivo_alteracao_obrigatorio' using errcode = 'P0001';
  end if;
  select coalesce(max(numero_ocorrencia), 0) + 1 into v_numero
  from public.espacos_escala where escala_id = v_competencia.escala_assistencia_id;
  insert into public.espacos_escala (
    escala_id, familia_id, paciente_id, numero_ocorrencia, inicio, fim,
    tipo_turno, valor_estimado, status, competencia_id, origem
  ) values (
    v_competencia.escala_assistencia_id, v_competencia.familia_id,
    v_competencia.paciente_id, v_numero, p_inicio, p_fim, 'customizado',
    p_valor, 'vago', p_competencia_id, 'extra'
  ) returning id into v_espaco_id;
  insert into public.escala_auditoria (
    familia_id, ator_id, acao, espaco_id, competencia_id, motivo_codigo,
    motivo_texto, origem, estado_novo
  ) values (
    v_competencia.familia_id, auth.uid(), 'extra_criado', v_espaco_id,
    p_competencia_id, p_motivo_codigo, p_motivo_texto, 'gestao_mensal',
    jsonb_build_object('inicio', p_inicio, 'fim', p_fim, 'valor', p_valor)
  );
  return v_espaco_id;
end;
$$;

create or replace function public.atribuir_plantoes_gestao_mensal(
  p_espaco_ids uuid[],
  p_profissional_id uuid,
  p_valor numeric,
  p_pagador_id uuid,
  p_quem_paga varchar,
  p_destinatario_nota varchar,
  p_transporte_tipo varchar,
  p_transporte_valor numeric,
  p_observacoes text,
  p_aceitar_risco_mei boolean default false,
  p_motivo_codigo varchar default null,
  p_motivo_texto text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_espaco_id uuid;
  v_espaco public.espacos_escala%rowtype;
  v_competencia public.competencias_escala%rowtype;
  v_plantao_id uuid;
  v_plantao_ids uuid[] := '{}'::uuid[];
  v_confirmados_pagador integer;
  v_confirmados_total integer;
begin
  if cardinality(p_espaco_ids) < 1 or cardinality(p_espaco_ids) > 62
    or p_valor <= 0 or p_quem_paga not in ('empresa', 'familia')
    or p_destinatario_nota not in ('empresa', 'familia')
    or p_transporte_tipo not in ('nao_se_aplica','uber_empresa','uber_familia','ja_pago','reembolsar')
    or p_transporte_valor < 0 then
    raise exception 'atribuicao_invalida' using errcode = 'P0001';
  end if;
  foreach v_espaco_id in array p_espaco_ids loop
    select * into v_espaco from public.espacos_escala where id = v_espaco_id for update;
    if not found or v_espaco.competencia_id is null
      or not public.usuario_pode_gerir_paciente(auth.uid(), v_espaco.paciente_id) then
      raise exception 'espaco_nao_autorizado' using errcode = '42501';
    end if;
    select * into v_competencia from public.competencias_escala
      where id = v_espaco.competencia_id;
    if v_competencia.status = 'publicada'
      and length(trim(coalesce(p_motivo_codigo, '') || coalesce(p_motivo_texto, ''))) < 3 then
      raise exception 'motivo_alteracao_obrigatorio' using errcode = 'P0001';
    end if;
    if exists (
      select 1 from public.plantoes p
      where p.profissional_id = p_profissional_id and p.deletado_em is null
        and p.status not in ('cancelado','recusado','expirado','sem_acordo')
        and tstzrange(p.inicio,p.fim,'[)') && tstzrange(v_espaco.inicio,v_espaco.fim,'[)')
    ) then raise exception 'conflito_agenda_profissional' using errcode = 'P0001'; end if;

    select count(*) into v_confirmados_pagador from public.plantoes p
    where p.profissional_id = p_profissional_id and p.pagador_escala_id = p_pagador_id
      and p.deletado_em is null and p.status in ('agendado','em_andamento','finalizado')
      and date_trunc('week', p.inicio at time zone 'America/Sao_Paulo') =
        date_trunc('week', v_espaco.inicio at time zone 'America/Sao_Paulo');
    select count(*) into v_confirmados_total from public.plantoes p
    where p.profissional_id = p_profissional_id and p.deletado_em is null
      and p.status in ('agendado','em_andamento','finalizado')
      and date_trunc('week', p.inicio at time zone 'America/Sao_Paulo') =
        date_trunc('week', v_espaco.inicio at time zone 'America/Sao_Paulo');
    if v_confirmados_total >= 4 then
      raise exception 'limite_mei_total_semanal' using errcode = 'P0001';
    end if;
    if v_confirmados_pagador >= 2 and not p_aceitar_risco_mei then
      raise exception 'risco_mei_confirmacao_obrigatoria' using errcode = 'P0001';
    end if;

    update public.espacos_escala set valor_estimado = p_valor where id = v_espaco.id;
    v_plantao_id := public.criar_convite_gestor_espaco(v_espaco.id, p_profissional_id, false);
    update public.plantoes set pagador_escala_id = p_pagador_id, valor_bruto = p_valor
      where id = v_plantao_id;
    insert into public.condicoes_operacionais_plantao (
      plantao_id, competencia_id, espaco_id, quem_paga, destinatario_nota,
      transporte_tipo, transporte_valor, observacoes, criado_por
    ) values (
      v_plantao_id, v_espaco.competencia_id, v_espaco.id, p_quem_paga,
      p_destinatario_nota, p_transporte_tipo, p_transporte_valor,
      coalesce(p_observacoes, ''), auth.uid()
    );
    if v_confirmados_pagador >= 2 then
      insert into public.confirmacoes_risco_gestao (
        plantao_id, tipo, detalhes, confirmado_por
      ) values (
        v_plantao_id, 'limite_mei_projetado',
        jsonb_build_object('confirmadosAtuais', v_confirmados_pagador, 'pagadorId', p_pagador_id),
        auth.uid()
      );
    end if;
    update public.escala_auditoria set
      espaco_id = v_espaco.id,
      competencia_id = v_espaco.competencia_id,
      motivo_codigo = p_motivo_codigo,
      motivo_texto = p_motivo_texto,
      origem = 'gestao_mensal'
    where plantao_id = v_plantao_id and acao = 'criado';
    v_plantao_ids := array_append(v_plantao_ids, v_plantao_id);
  end loop;
  return jsonb_build_object('plantaoIds', v_plantao_ids, 'quantidade', cardinality(v_plantao_ids));
end;
$$;

create or replace function public.listar_espacos_gestao_mensal(
  p_paciente_id uuid,
  p_mes date
)
returns table (
  competencia_id uuid, competencia_status varchar, espaco_id uuid, inicio timestamptz,
  fim timestamptz, tipo_turno varchar, origem varchar, espaco_status varchar,
  valor_estimado numeric, plantao_id uuid, plantao_status varchar,
  profissional_id uuid, profissional_nome varchar, categoria varchar,
  valor_bruto numeric, pagador_id uuid, quem_paga varchar, destinatario_nota varchar,
  transporte_tipo varchar, transporte_valor numeric, observacoes text,
  possui_historico boolean
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select c.id, c.status, e.id, e.inicio, e.fim, e.tipo_turno, e.origem, e.status,
    e.valor_estimado, pl.id, pl.status, pl.profissional_id, pp.nome_completo,
    u.tipo, pl.valor_bruto, pl.pagador_escala_id, co.quem_paga,
    co.destinatario_nota, co.transporte_tipo, co.transporte_valor, co.observacoes,
    exists (select 1 from public.escala_auditoria a where a.espaco_id = e.id)
  from public.competencias_escala c
  join public.espacos_escala e on e.competencia_id = c.id
  left join public.plantoes pl on pl.espaco_escala_id = e.id and pl.deletado_em is null
    and pl.status not in ('cancelado','recusado','expirado','sem_acordo')
  left join public.perfis_profissional pp on pp.usuario_id = pl.profissional_id
  left join public.usuarios u on u.id = pl.profissional_id
  left join public.condicoes_operacionais_plantao co on co.plantao_id = pl.id
  where c.paciente_id = p_paciente_id and c.mes = p_mes
    and public.usuario_pode_gerir_paciente(auth.uid(), c.paciente_id)
  order by e.inicio, e.tipo_turno, pp.nome_completo;
$$;

revoke all on function public.usuario_pode_gerir_paciente(uuid, uuid),
  public.listar_casas_gestao_mensal(),
  public.salvar_configuracao_casa_gestao(uuid,varchar,smallint[],time,time,time,time,numeric,uuid),
  public.gerar_competencia_escala_gestao(uuid,date),
  public.publicar_competencia_escala_gestao(uuid),
  public.criar_espaco_extra_gestao(uuid,timestamptz,timestamptz,numeric,varchar,text),
  public.atribuir_plantoes_gestao_mensal(uuid[],uuid,numeric,uuid,varchar,varchar,varchar,numeric,text,boolean,varchar,text),
  public.listar_espacos_gestao_mensal(uuid,date)
from public, anon;

grant execute on function public.usuario_pode_gerir_paciente(uuid, uuid),
  public.listar_casas_gestao_mensal(),
  public.salvar_configuracao_casa_gestao(uuid,varchar,smallint[],time,time,time,time,numeric,uuid),
  public.gerar_competencia_escala_gestao(uuid,date),
  public.publicar_competencia_escala_gestao(uuid),
  public.criar_espaco_extra_gestao(uuid,timestamptz,timestamptz,numeric,varchar,text),
  public.atribuir_plantoes_gestao_mensal(uuid[],uuid,numeric,uuid,varchar,varchar,varchar,numeric,text,boolean,varchar,text),
  public.listar_espacos_gestao_mensal(uuid,date)
to authenticated;
