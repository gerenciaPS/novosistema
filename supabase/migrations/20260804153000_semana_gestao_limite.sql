-- Semana operacional e aceite explicito do limite por profissional/pagador.

create table public.aceites_risco_limite_semanal (
  id uuid primary key default gen_random_uuid(),
  plantao_id uuid not null unique references public.plantoes(id) on delete cascade,
  profissional_id uuid not null references public.usuarios(id),
  pagador_escala_id uuid not null references public.pagadores_escala(id),
  semana_inicio date not null,
  quantidade_confirmada smallint not null check (quantidade_confirmada > 2),
  confirmado_por uuid not null references public.usuarios(id),
  confirmado_em timestamptz not null default now(),
  detalhes jsonb not null default '{}'::jsonb
);

create index aceites_risco_limite_par_idx
on public.aceites_risco_limite_semanal (
  profissional_id, pagador_escala_id, semana_inicio, confirmado_em desc
);

create function public.invalidar_aceite_risco_semanal()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if old.profissional_id is distinct from new.profissional_id
    or old.pagador_escala_id is distinct from new.pagador_escala_id
    or old.inicio is distinct from new.inicio
    or (old.status in ('agendado', 'em_andamento', 'finalizado')
      and new.status not in ('agendado', 'em_andamento', 'finalizado')) then
    delete from public.aceites_risco_limite_semanal where plantao_id = new.id;
  end if;
  return new;
end;
$$;

create trigger plantoes_invalidar_aceite_risco_semanal
after update of profissional_id, pagador_escala_id, inicio, status on public.plantoes
for each row execute function public.invalidar_aceite_risco_semanal();

create function public.confirmar_risco_limite_semanal(p_plantao_id uuid)
returns public.aceites_risco_limite_semanal
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_ator uuid := auth.uid();
  v_tipo varchar;
  v_plantao public.plantoes%rowtype;
  v_semana date;
  v_quantidade integer;
  v_aceite public.aceites_risco_limite_semanal%rowtype;
begin
  select tipo into v_tipo from public.usuarios
  where id = v_ator and deletado_em is null;
  select * into v_plantao from public.plantoes
  where id = p_plantao_id and deletado_em is null and profissional_id is not null;
  if v_plantao.id is null then
    raise exception 'plantao_nao_encontrado' using errcode = 'P0002';
  end if;
  if not (
    v_tipo = 'admin'
    or (v_tipo = 'familia' and v_plantao.familia_id = v_ator)
    or (
      v_tipo = 'gestor_escala' and exists (
        select 1 from public.vinculos_gestor_familia v
        where v.gestor_id = v_ator and v.familia_id = v_plantao.familia_id and v.status = 'ativo'
      )
    )
  ) then
    raise exception 'confirmacao_risco_nao_autorizada' using errcode = '42501';
  end if;
  if v_plantao.status not in ('agendado', 'em_andamento', 'finalizado') then
    raise exception 'plantao_ainda_nao_confirmado' using errcode = 'P0001';
  end if;

  v_semana := date_trunc('week', v_plantao.inicio at time zone 'America/Sao_Paulo')::date;
  perform pg_advisory_xact_lock(hashtextextended(
    v_plantao.profissional_id::text || ':' || v_plantao.pagador_escala_id::text || ':' || v_semana::text,
    2036
  ));
  select count(*) into v_quantidade from public.plantoes p
  where p.profissional_id = v_plantao.profissional_id
    and p.pagador_escala_id = v_plantao.pagador_escala_id
    and p.deletado_em is null
    and p.status in ('agendado', 'em_andamento', 'finalizado')
    and (p.inicio at time zone 'America/Sao_Paulo')::date >= v_semana
    and (p.inicio at time zone 'America/Sao_Paulo')::date < v_semana + 7;
  if v_quantidade <= 2 then
    raise exception 'limite_semanal_nao_excedido' using errcode = 'P0001';
  end if;

  insert into public.aceites_risco_limite_semanal (
    plantao_id, profissional_id, pagador_escala_id, semana_inicio,
    quantidade_confirmada, confirmado_por, detalhes
  ) values (
    v_plantao.id, v_plantao.profissional_id, v_plantao.pagador_escala_id,
    v_semana, v_quantidade, v_ator,
    jsonb_build_object(
      'regra', 'mais_de_dois_plantoes_confirmados_por_semana_e_pagador',
      'fuso', 'America/Sao_Paulo'
    )
  )
  on conflict (plantao_id) do update set
    profissional_id = excluded.profissional_id,
    pagador_escala_id = excluded.pagador_escala_id,
    semana_inicio = excluded.semana_inicio,
    quantidade_confirmada = excluded.quantidade_confirmada,
    confirmado_por = excluded.confirmado_por,
    confirmado_em = now(),
    detalhes = excluded.detalhes
  returning * into v_aceite;
  return v_aceite;
end;
$$;

create function public.listar_profissionais_gestao_escala()
returns table (id uuid, nome varchar, categoria varchar)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select u.id, p.nome_completo, u.tipo
  from public.usuarios u
  join public.perfis_profissional p on p.usuario_id = u.id
  join public.usuarios ator on ator.id = auth.uid()
  where ator.tipo in ('gestor_escala', 'admin')
    and u.tipo in ('cuidador', 'tecnico', 'enfermeiro')
    and u.perfil_completo and u.deletado_em is null
  order by p.nome_completo;
$$;

create function public.listar_plantoes_semana_gestao(p_inicio date)
returns table (
  id uuid, paciente_id uuid, paciente_nome varchar, profissional_id uuid,
  pagador_id uuid, inicio timestamptz, fim timestamptz, data_local date,
  turno varchar, status varchar, convite_pendente boolean,
  confirmado_no_limite boolean, excede_limite_semanal boolean,
  risco_confirmado boolean, confirmados_na_semana bigint, pendentes_na_semana bigint
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  with scoped as (
    select
      pl.*,
      (pl.inicio at time zone 'America/Sao_Paulo')::date as data_local,
      case when extract(hour from pl.inicio at time zone 'America/Sao_Paulo') >= 18
        or extract(hour from pl.inicio at time zone 'America/Sao_Paulo') < 6
        then 'noturno'::varchar else 'diurno'::varchar end as turno,
      pl.status in ('agendado', 'em_andamento', 'finalizado') as confirmado,
      pl.status in ('convite_enviado', 'interesse_manifestado', 'em_negociacao') as pendente
    from public.plantoes pl
    join public.usuarios ator on ator.id = auth.uid()
    where ator.tipo in ('gestor_escala', 'admin')
      and pl.deletado_em is null and pl.profissional_id is not null
      and (pl.inicio at time zone 'America/Sao_Paulo')::date >= p_inicio
      and (pl.inicio at time zone 'America/Sao_Paulo')::date < p_inicio + 7
      and (
        ator.tipo = 'admin'
        or exists (
          select 1 from public.vinculos_gestor_familia v
          where v.gestor_id = ator.id and v.familia_id = pl.familia_id and v.status = 'ativo'
        )
      )
  ), ranked as (
    select
      s.*,
      count(*) filter (where s.confirmado) over (
        partition by s.profissional_id, s.pagador_escala_id
      ) as confirmados,
      count(*) filter (where s.pendente) over (
        partition by s.profissional_id, s.pagador_escala_id
      ) as pendentes,
      case when s.confirmado then row_number() over (
        partition by s.profissional_id, s.pagador_escala_id, s.confirmado
        order by s.inicio, s.id
      ) else null end as ordem_confirmada
    from scoped s
  )
  select
    r.id, r.paciente_id, p.nome_completo, r.profissional_id,
    r.pagador_escala_id, r.inicio, r.fim, r.data_local, r.turno, r.status,
    r.pendente, r.confirmado,
    coalesce(r.ordem_confirmada > 2, false),
    exists (select 1 from public.aceites_risco_limite_semanal a where a.plantao_id = r.id),
    r.confirmados, r.pendentes
  from ranked r
  join public.pacientes p on p.id = r.paciente_id
  order by r.inicio, r.profissional_id;
$$;

alter table public.aceites_risco_limite_semanal enable row level security;
create policy aceites_risco_semana_participantes_select
on public.aceites_risco_limite_semanal for select to authenticated
using (exists (
  select 1 from public.plantoes p
  where p.id = plantao_id and (
    p.familia_id = (select auth.uid())
    or exists (
      select 1 from public.vinculos_gestor_familia v
      where v.gestor_id = (select auth.uid()) and v.familia_id = p.familia_id and v.status = 'ativo'
    )
  )
));

revoke all on public.aceites_risco_limite_semanal from public, anon, authenticated;
grant select on public.aceites_risco_limite_semanal to authenticated;
grant all on public.aceites_risco_limite_semanal to service_role;
revoke all on function public.confirmar_risco_limite_semanal(uuid),
  public.listar_profissionais_gestao_escala(), public.listar_plantoes_semana_gestao(date)
from public, anon;
grant execute on function public.confirmar_risco_limite_semanal(uuid),
  public.listar_profissionais_gestao_escala(), public.listar_plantoes_semana_gestao(date)
to authenticated;
