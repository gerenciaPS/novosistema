-- Modulos 08/09: motor versionado e snapshot auditavel da taxa por selo.

update public.taxas_plataforma
set ativa = true
where vigente_ate is null
  and percentual = 0.1500;

alter table public.plantoes
  add column taxa_selo varchar(10) not null default 'sem_selo'
    check (taxa_selo in ('sem_selo', 'bronze', 'prata', 'ouro')),
  add column taxa_percentual numeric(5,4) not null default 0.1500
    check (taxa_percentual between 0 and 1),
  add column taxa_configuracao_id uuid references public.taxas_plataforma(id),
  add column taxa_politica varchar(20) not null default 'fixa_mvp'
    check (taxa_politica in ('fixa_mvp', 'selo_versionada'));

alter table public.pagamentos
  add column taxa_selo varchar(10) not null default 'sem_selo'
    check (taxa_selo in ('sem_selo', 'bronze', 'prata', 'ouro')),
  add column taxa_percentual numeric(5,4) not null default 0.1500
    check (taxa_percentual between 0 and 1),
  add column taxa_configuracao_id uuid references public.taxas_plataforma(id),
  add column taxa_politica varchar(20) not null default 'fixa_mvp'
    check (taxa_politica in ('fixa_mvp', 'selo_versionada'));

create or replace function public.resolver_taxa_plataforma(
  p_profissional_id uuid,
  p_data date default current_date
)
returns table (
  configuracao_id uuid,
  selo varchar,
  percentual numeric
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_selo varchar(10) := 'sem_selo';
begin
  if p_profissional_id is not null then
    select coalesce(pp.selo_presenca, 'sem_selo')
    into v_selo
    from public.perfis_profissional pp
    where pp.usuario_id = p_profissional_id;
    v_selo := coalesce(v_selo, 'sem_selo');
  end if;

  return query
  select t.id, t.selo, t.percentual
  from public.taxas_plataforma t
  where t.selo = v_selo
    and t.ativa
    and t.vigente_de <= p_data
    and (t.vigente_ate is null or t.vigente_ate >= p_data)
  order by t.vigente_de desc, t.criado_em desc
  limit 1;
  if found then return; end if;

  return query
  select t.id, t.selo, t.percentual
  from public.taxas_plataforma t
  where t.selo = 'sem_selo'
    and t.ativa
    and t.vigente_de <= p_data
    and (t.vigente_ate is null or t.vigente_ate >= p_data)
  order by t.vigente_de desc, t.criado_em desc
  limit 1;
  if found then return; end if;

  return query select null::uuid, v_selo, 0.1500::numeric;
end;
$$;

create or replace function public.aplicar_taxa_plantao()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_configuracao_id uuid;
  v_selo varchar(10);
  v_percentual numeric(5,4);
  v_recalcular boolean;
begin
  v_recalcular := tg_op = 'INSERT'
    or (
      new.status = 'agendado'
      and (
        old.status is distinct from new.status
        or old.profissional_id is distinct from new.profissional_id
        or old.valor_bruto is distinct from new.valor_bruto
      )
    )
    or (
      old.status not in ('agendado', 'em_andamento', 'finalizado', 'cancelado')
      and (
        old.profissional_id is distinct from new.profissional_id
        or old.valor_bruto is distinct from new.valor_bruto
      )
    );

  if not v_recalcular then
    new.taxa_selo := old.taxa_selo;
    new.taxa_percentual := old.taxa_percentual;
    new.taxa_configuracao_id := old.taxa_configuracao_id;
    new.taxa_politica := old.taxa_politica;
    new.taxa_plataforma := old.taxa_plataforma;
    new.valor_liquido := old.valor_liquido;
    return new;
  end if;

  select r.configuracao_id, r.selo, r.percentual
  into v_configuracao_id, v_selo, v_percentual
  from public.resolver_taxa_plataforma(new.profissional_id, current_date) r;

  new.taxa_selo := v_selo;
  new.taxa_percentual := v_percentual;
  new.taxa_configuracao_id := v_configuracao_id;
  new.taxa_politica := 'selo_versionada';
  new.taxa_plataforma := round(new.valor_bruto * v_percentual, 2);
  new.valor_liquido := new.valor_bruto - new.taxa_plataforma;
  return new;
end;
$$;

create trigger plantoes_aplicar_taxa_por_selo
before insert or update on public.plantoes
for each row execute function public.aplicar_taxa_plantao();

create or replace function public.snapshot_taxa_pagamento()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_plantao public.plantoes%rowtype;
begin
  if tg_op = 'UPDATE' then
    new.valor_bruto := old.valor_bruto;
    new.taxa_plataforma := old.taxa_plataforma;
    new.valor_liquido := old.valor_liquido;
    new.taxa_selo := old.taxa_selo;
    new.taxa_percentual := old.taxa_percentual;
    new.taxa_configuracao_id := old.taxa_configuracao_id;
    new.taxa_politica := old.taxa_politica;
    return new;
  end if;

  select * into v_plantao
  from public.plantoes
  where id = new.plantao_id;
  if not found then
    raise exception 'plantao_pagamento_nao_encontrado' using errcode = 'P0002';
  end if;
  new.valor_bruto := v_plantao.valor_bruto;
  new.taxa_plataforma := v_plantao.taxa_plataforma;
  new.valor_liquido := v_plantao.valor_liquido;
  new.taxa_selo := v_plantao.taxa_selo;
  new.taxa_percentual := v_plantao.taxa_percentual;
  new.taxa_configuracao_id := v_plantao.taxa_configuracao_id;
  new.taxa_politica := v_plantao.taxa_politica;
  return new;
end;
$$;

create trigger pagamentos_snapshot_taxa
before insert or update on public.pagamentos
for each row execute function public.snapshot_taxa_pagamento();

revoke all on function public.resolver_taxa_plataforma(uuid, date)
  from public, anon, authenticated;
revoke all on function public.aplicar_taxa_plantao()
  from public, anon, authenticated;
revoke all on function public.snapshot_taxa_pagamento()
  from public, anon, authenticated;

grant execute on function public.resolver_taxa_plataforma(uuid, date) to service_role;
