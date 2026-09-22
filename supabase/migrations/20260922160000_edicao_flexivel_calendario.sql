-- Permite editar a necessidade planejada sem confundir vaga/convite com contrato confirmado.
-- Um unico espaco visual pode reunir varios contratos profissionais e coberturas familiares.

drop index if exists public.plantoes_espaco_ativo_idx;

alter table public.plantoes
  drop constraint if exists plantoes_sem_sobreposicao_paciente;

create unique index if not exists plantoes_espaco_profissional_ativo_idx
on public.plantoes (espaco_escala_id, profissional_id)
where espaco_escala_id is not null
  and profissional_id is not null
  and deletado_em is null
  and status not in ('cancelado', 'recusado', 'expirado', 'sem_acordo');

create or replace function public.bloquear_plantao_sobreposto_paciente()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
declare
  v_espaco_permitido uuid := new.espaco_escala_id;
  v_configuracao text;
begin
  if new.deletado_em is not null
    or new.status in ('cancelado', 'recusado', 'expirado', 'sem_acordo') then
    return new;
  end if;

  if v_espaco_permitido is null then
    v_configuracao := current_setting('app.espaco_escala_id', true);
    if v_configuracao ~ '^[0-9a-fA-F-]{36}$' then
      v_espaco_permitido := v_configuracao::uuid;
    end if;
  end if;

  perform pg_advisory_xact_lock(hashtextextended(new.paciente_id::text, 20260922));
  if exists (
    select 1
    from public.plantoes p
    where p.id is distinct from new.id
      and p.paciente_id = new.paciente_id
      and p.deletado_em is null
      and p.status not in ('cancelado', 'recusado', 'expirado', 'sem_acordo')
      and tstzrange(p.inicio, p.fim, '[)') && tstzrange(new.inicio, new.fim, '[)')
      and (v_espaco_permitido is null or p.espaco_escala_id is distinct from v_espaco_permitido)
  ) then
    raise exception 'plantao_horario_ja_ocupado' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists plantoes_validar_sobreposicao_paciente on public.plantoes;
create trigger plantoes_validar_sobreposicao_paciente
before insert or update of paciente_id, inicio, fim, status, deletado_em, espaco_escala_id
on public.plantoes
for each row execute function public.bloquear_plantao_sobreposto_paciente();

drop index if exists public.coberturas_familiares_espaco_ativa_idx;
create unique index coberturas_familiares_espaco_nome_ativo_idx
on public.coberturas_familiares_espaco (espaco_id, lower(nome))
where ativo;

create or replace function public.escalar_familiar_espaco(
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
  if v_espaco.status in ('desativado', 'folga_escala') then
    raise exception 'espaco_indisponivel' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from public.coberturas_familiares_espaco
    where espaco_id = p_espaco_id and ativo and lower(nome) = lower(trim(p_nome))
  ) then
    raise exception 'familiar_ja_escalado' using errcode = 'P0001';
  end if;

  insert into public.coberturas_familiares_espaco (
    espaco_id, familia_id, nome, vinculo, telefone
  ) values (
    p_espaco_id, v_familia_id, trim(p_nome), trim(p_vinculo), trim(p_telefone)
  );

  if length(trim(coalesce(p_observacao, ''))) > 0 then
    update public.espacos_escala
    set observacao = trim(p_observacao)
    where id = p_espaco_id;
  end if;

  insert into public.auditoria_espacos_escala (
    espaco_id, familia_id, ator_id, acao, estado_anterior, estado_novo
  ) values (
    p_espaco_id, v_familia_id, v_familia_id, 'familiar_escalado', '{}'::jsonb,
    jsonb_build_object('nome', trim(p_nome), 'vinculo', trim(p_vinculo))
  );
  return p_espaco_id;
end;
$$;

create or replace function public.atualizar_espaco_escala(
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
    if v_espaco.status <> 'familiar' and not exists (
      select 1 from public.coberturas_familiares_espaco where espaco_id = p_espaco_id and ativo
    ) then
      raise exception 'espaco_nao_familiar' using errcode = 'P0001';
    end if;
    update public.coberturas_familiares_espaco
    set ativo = false, encerrado_em = now()
    where espaco_id = p_espaco_id and ativo;
    update public.espacos_escala set
      status = case when status = 'familiar' then 'vago' else status end,
      familiar_nome = null, familiar_vinculo = null, familiar_telefone = null
    where id = p_espaco_id;
  elsif p_acao = 'desativar' then
    if length(trim(coalesce(p_texto, ''))) < 3 then
      raise exception 'motivo_desativacao_obrigatorio' using errcode = 'P0001';
    end if;
    if exists (
      select 1 from public.plantoes
      where espaco_escala_id = p_espaco_id and deletado_em is null
        and profissional_id is not null and status in ('agendado', 'em_andamento')
    ) then
      raise exception 'espaco_com_profissional' using errcode = 'P0001';
    end if;
    update public.plantoes set status = 'cancelado'
    where espaco_escala_id = p_espaco_id and deletado_em is null
      and status in ('vago', 'convite_enviado', 'interesse_manifestado', 'em_negociacao');
    update public.coberturas_familiares_espaco
    set ativo = false, encerrado_em = now()
    where espaco_id = p_espaco_id and ativo;
    update public.espacos_escala set
      status = 'desativado', motivo_desativacao = trim(p_texto),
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

create or replace function public.editar_horario_espaco_escala(
  p_espaco_id uuid,
  p_inicio timestamptz,
  p_fim timestamptz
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
  if v_espaco.status = 'folga_escala' then
    raise exception 'folga_nao_editavel' using errcode = 'P0001';
  end if;
  if p_fim <= p_inicio or extract(epoch from (p_fim - p_inicio)) / 3600 > 24 then
    raise exception 'horario_plantao_invalido' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from public.plantoes
    where espaco_escala_id = p_espaco_id and deletado_em is null
      and profissional_id is not null and status in ('agendado', 'em_andamento')
  ) then
    raise exception 'horario_com_profissional_confirmado' using errcode = 'P0001';
  end if;

  perform set_config('app.espaco_escala_id', p_espaco_id::text, true);
  update public.plantoes set inicio = p_inicio, fim = p_fim
  where espaco_escala_id = p_espaco_id and deletado_em is null
    and status in ('vago', 'convite_enviado', 'interesse_manifestado', 'em_negociacao');
  update public.espacos_escala set inicio = p_inicio, fim = p_fim where id = p_espaco_id;
  perform set_config('app.espaco_escala_id', '', true);
  return p_espaco_id;
end;
$$;

create or replace function public.criar_plantao_para_espaco(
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
  if v_espaco.status in ('desativado', 'folga_escala') then
    raise exception 'espaco_indisponivel' using errcode = 'P0001';
  end if;
  if p_profissional_id is not null and exists (
    select 1 from public.plantoes
    where espaco_escala_id = p_espaco_id and profissional_id = p_profissional_id
      and deletado_em is null and status not in ('cancelado', 'recusado', 'expirado', 'sem_acordo')
  ) then
    raise exception 'profissional_ja_escalado_no_espaco' using errcode = 'P0001';
  end if;

  perform set_config('app.espaco_escala_id', p_espaco_id::text, true);
  v_plantao_id := public.criar_meu_plantao(
    v_espaco.paciente_id, p_profissional_id, p_tipo_solicitacao, p_modo_escala,
    v_espaco.inicio, v_espaco.fim, p_valor_bruto, p_aceitar_risco_trabalhista
  );
  update public.plantoes set espaco_escala_id = p_espaco_id where id = v_plantao_id;
  perform set_config('app.espaco_escala_id', '', true);
  return v_plantao_id;
end;
$$;

create or replace function public.editar_escala_assistencia(
  p_escala_id uuid,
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
  v_quantidade integer;
  v_corte date := greatest(p_data_inicio, (now() at time zone 'America/Sao_Paulo')::date);
  v_corte_instante timestamptz;
  v_numero_base integer;
begin
  v_corte_instante := v_corte::timestamp at time zone 'America/Sao_Paulo';
  if not exists (
    select 1 from public.escalas_assistencia
    where id = p_escala_id and paciente_id = p_paciente_id and familia_id = v_familia_id
    for update
  ) then
    raise exception 'escala_nao_encontrada' using errcode = 'P0002';
  end if;
  if jsonb_typeof(p_ocorrencias) <> 'array' then
    raise exception 'ocorrencias_invalidas' using errcode = 'P0001';
  end if;
  v_quantidade := jsonb_array_length(p_ocorrencias);
  if v_quantidade < 1 or v_quantidade > 800 then
    raise exception 'quantidade_ocorrencias_invalida' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from public.plantoes p
    join public.espacos_escala e on e.id = p.espaco_escala_id
    where e.escala_id = p_escala_id and e.inicio >= v_corte_instante
      and p.deletado_em is null and p.profissional_id is not null
      and p.status in ('agendado', 'em_andamento')
  ) then
    raise exception 'escala_com_profissionais' using errcode = 'P0001';
  end if;

  update public.plantoes p set status = 'cancelado'
  from public.espacos_escala e
  where p.espaco_escala_id = e.id and e.escala_id = p_escala_id
    and e.inicio >= v_corte_instante and p.deletado_em is null
    and p.status in ('vago', 'convite_enviado', 'interesse_manifestado', 'em_negociacao');

  delete from public.itens_disponibilidade_escala item
  using public.espacos_escala e
  where item.espaco_id = e.id and e.escala_id = p_escala_id
    and e.inicio >= v_corte_instante;

  delete from public.espacos_escala
  where escala_id = p_escala_id and inicio >= v_corte_instante;

  update public.escala_participantes
  set status = 'encerrado',
      fim_vigencia = greatest(inicio_vigencia, v_corte - 1)
  where escala_id = p_escala_id and status = 'ativo';

  update public.escalas_assistencia set
    nome = p_nome, tipo = p_tipo, data_inicio = p_data_inicio, data_fim = p_data_fim,
    configuracao = coalesce(p_configuracao, '{}'::jsonb), status = 'ativa'
  where id = p_escala_id;

  select coalesce(max(numero_ocorrencia), 0) into v_numero_base
  from public.espacos_escala where escala_id = p_escala_id;

  insert into public.espacos_escala (
    escala_id, familia_id, paciente_id, numero_ocorrencia, inicio, fim, tipo_turno,
    status, valor_estimado
  )
  select
    p_escala_id, v_familia_id, p_paciente_id,
    v_numero_base + row_number() over (order by ocorrencia.inicio, ocorrencia.tipo_turno),
    ocorrencia.inicio, ocorrencia.fim, ocorrencia.tipo_turno,
    coalesce(ocorrencia.status, 'vago'), ocorrencia.valor_estimado
  from jsonb_to_recordset(p_ocorrencias) as ocorrencia(
    numero integer, inicio timestamptz, fim timestamptz, tipo_turno varchar,
    status varchar, valor_estimado numeric
  )
  where ocorrencia.inicio >= v_corte_instante;

  return p_escala_id;
end;
$$;

revoke all on function public.editar_horario_espaco_escala(uuid, timestamptz, timestamptz)
from public, anon;
grant execute on function public.editar_horario_espaco_escala(uuid, timestamptz, timestamptz)
to authenticated;
