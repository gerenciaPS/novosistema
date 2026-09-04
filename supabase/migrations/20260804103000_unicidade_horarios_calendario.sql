-- Garante um unico intervalo de cobertura por pessoa assistida.

create extension if not exists btree_gist with schema extensions;

do $$
begin
  if exists (
    select 1
    from public.espacos_escala e
    group by e.paciente_id, e.inicio, e.fim
    having count(*) filter (
      where e.status = 'familiar'
        or exists (
          select 1 from public.plantoes p
          where p.espaco_escala_id = e.id
            and p.deletado_em is null
            and p.status not in ('cancelado', 'recusado', 'expirado', 'sem_acordo')
        )
    ) > 1
  ) then
    raise exception 'duplicidade_com_multiplas_coberturas_reais';
  end if;
end;
$$;

create temporary table espacos_calendario_mantidos on commit drop as
select id, paciente_id, inicio, fim
from (
  select
    e.id,
    e.paciente_id,
    e.inicio,
    e.fim,
    row_number() over (
      partition by e.paciente_id, e.inicio, e.fim
      order by
        exists (
          select 1 from public.plantoes p
          where p.espaco_escala_id = e.id
            and p.deletado_em is null
            and p.status not in ('cancelado', 'recusado', 'expirado', 'sem_acordo')
        ) desc,
        (e.status = 'familiar') desc,
        (e.status = 'desativado') desc,
        (e.status = 'vago') desc,
        e.criado_em asc,
        e.id asc
    ) as posicao
  from public.espacos_escala e
) classificados
where posicao = 1;

-- Plantoes avulsos com o mesmo intervalo passam a ocupar o unico espaco mantido.
update public.plantoes p
set espaco_escala_id = mantido.id
from espacos_calendario_mantidos mantido
join public.espacos_escala e on e.id = mantido.id
where p.espaco_escala_id is null
  and p.deletado_em is null
  and p.status not in ('cancelado', 'recusado', 'expirado', 'sem_acordo')
  and p.paciente_id = mantido.paciente_id
  and p.inicio = mantido.inicio
  and p.fim = mantido.fim
  and e.status = 'vago'
  and not exists (
    select 1 from public.plantoes ocupado
    where ocupado.espaco_escala_id = mantido.id
      and ocupado.deletado_em is null
      and ocupado.status not in ('cancelado', 'recusado', 'expirado', 'sem_acordo')
  );

delete from public.espacos_escala duplicado
using espacos_calendario_mantidos mantido
where duplicado.paciente_id = mantido.paciente_id
  and duplicado.inicio = mantido.inicio
  and duplicado.fim = mantido.fim
  and duplicado.id <> mantido.id;

-- Configuracoes sem nenhum horario restante nao devem continuar aparecendo no calendario.
delete from public.escalas_assistencia escala
where not exists (
  select 1 from public.espacos_escala espaco where espaco.escala_id = escala.id
);

do $$
begin
  if exists (
    select 1
    from public.plantoes p
    join public.espacos_escala e
      on e.paciente_id = p.paciente_id
     and tstzrange(e.inicio, e.fim, '[)') && tstzrange(p.inicio, p.fim, '[)')
    where p.espaco_escala_id is null
      and p.deletado_em is null
      and p.status not in ('cancelado', 'recusado', 'expirado', 'sem_acordo')
  ) then
    raise exception 'plantao_avulso_conflitante_precisa_revisao';
  end if;
end;
$$;

alter table public.espacos_escala
  add constraint espacos_escala_sem_sobreposicao
  exclude using gist (
    paciente_id with =,
    tstzrange(inicio, fim, '[)') with &&
  );

alter table public.plantoes
  add constraint plantoes_sem_sobreposicao_paciente
  exclude using gist (
    paciente_id with =,
    tstzrange(inicio, fim, '[)') with &&
  )
  where (
    deletado_em is null
    and status not in ('cancelado', 'recusado', 'expirado', 'sem_acordo')
  );

create function public.bloquear_espaco_sobreposto_a_plantao()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(new.paciente_id::text, 20260804));
  if exists (
    select 1 from public.plantoes p
    where p.paciente_id = new.paciente_id
      and p.deletado_em is null
      and p.status not in ('cancelado', 'recusado', 'expirado', 'sem_acordo')
      and p.espaco_escala_id is distinct from new.id
      and tstzrange(p.inicio, p.fim, '[)') && tstzrange(new.inicio, new.fim, '[)')
  ) then
    raise exception 'espaco_horario_ja_ocupado' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger espacos_escala_bloquear_sobreposicao_plantao
before insert or update of paciente_id, inicio, fim on public.espacos_escala
for each row execute function public.bloquear_espaco_sobreposto_a_plantao();

create function public.bloquear_plantao_sobreposto_a_espaco()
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

  perform pg_advisory_xact_lock(hashtextextended(new.paciente_id::text, 20260804));
  if v_espaco_permitido is null then
    v_configuracao := current_setting('app.espaco_escala_id', true);
    if v_configuracao ~ '^[0-9a-fA-F-]{36}$' then
      v_espaco_permitido := v_configuracao::uuid;
    end if;
  end if;

  if exists (
    select 1 from public.espacos_escala e
    where e.paciente_id = new.paciente_id
      and e.id is distinct from v_espaco_permitido
      and tstzrange(e.inicio, e.fim, '[)') && tstzrange(new.inicio, new.fim, '[)')
  ) then
    raise exception 'plantao_horario_ja_ocupado' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger plantoes_bloquear_sobreposicao_espaco
before insert or update of paciente_id, inicio, fim, status, deletado_em, espaco_escala_id
on public.plantoes
for each row execute function public.bloquear_plantao_sobreposto_a_espaco();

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
  if v_espaco.status <> 'vago' or exists (
    select 1 from public.plantoes
    where espaco_escala_id = p_espaco_id and deletado_em is null
      and status not in ('cancelado', 'recusado', 'expirado', 'sem_acordo')
  ) then
    raise exception 'espaco_indisponivel' using errcode = 'P0001';
  end if;

  perform set_config('app.espaco_escala_id', p_espaco_id::text, true);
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
  perform set_config('app.espaco_escala_id', '', true);
  update public.plantoes set espaco_escala_id = p_espaco_id where id = v_plantao_id;
  return v_plantao_id;
end;
$$;
