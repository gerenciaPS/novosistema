-- Modulo 11: inventario, consumos imutaveis e alertas de abastecimento.

create table public.materiais (
  id uuid primary key default gen_random_uuid(),
  paciente_id uuid not null references public.pacientes(id) on delete cascade,
  nome varchar(200) not null check (char_length(btrim(nome)) >= 2),
  categoria varchar(30) not null check (categoria in (
    'fralda', 'luva', 'gaze', 'medicamento', 'sonda', 'equipamento', 'outro'
  )),
  quantidade numeric(12,2) not null check (quantidade > 0),
  unidade varchar(20) not null check (unidade in (
    'unidade', 'caixa', 'pacote', 'par', 'ml', 'litro', 'comprimido', 'rolo'
  )),
  preco_unitario numeric(10,2) check (preco_unitario is null or preco_unitario >= 0),
  data_compra date not null,
  validade date,
  foto_url text,
  observacoes text check (observacoes is null or char_length(observacoes) <= 2000),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  deletado_em timestamptz,
  constraint materiais_validade_compra check (validade is null or validade >= data_compra)
);

create table public.consumos_material (
  id uuid primary key default gen_random_uuid(),
  material_id uuid not null references public.materiais(id) on delete restrict,
  plantao_id uuid not null references public.plantoes(id) on delete restrict,
  profissional_id uuid not null references public.usuarios(id) on delete restrict,
  quantidade_consumida numeric(12,2) not null check (quantidade_consumida > 0),
  registrado_em timestamptz not null default now()
);

create table public.alertas_materiais (
  id uuid primary key default gen_random_uuid(),
  material_id uuid not null references public.materiais(id) on delete cascade,
  tipo varchar(30) not null check (tipo in ('estoque_baixo', 'estoque_critico', 'validade_proxima')),
  disparado_em timestamptz not null default now(),
  visualizado_em timestamptz
);

create index materiais_paciente_idx on public.materiais (paciente_id, criado_em desc)
where deletado_em is null;
create index consumos_material_historico_idx on public.consumos_material (material_id, registrado_em desc);
create unique index alertas_materiais_ativo_idx on public.alertas_materiais (material_id, tipo)
where visualizado_em is null;

create trigger materiais_atualizar_timestamp before update on public.materiais
for each row execute function public.atualizar_timestamp();

alter table public.materiais enable row level security;
alter table public.consumos_material enable row level security;
alter table public.alertas_materiais enable row level security;

create policy materiais_familia_select on public.materiais for select to authenticated using (
  deletado_em is null and exists (
    select 1 from public.pacientes p where p.id = paciente_id and p.familia_id = (select auth.uid())
  )
);
create policy materiais_profissional_plantao_select on public.materiais for select to authenticated using (
  deletado_em is null and exists (
    select 1 from public.plantoes pl where pl.paciente_id = paciente_id
      and pl.profissional_id = (select auth.uid()) and pl.status = 'em_andamento'
  )
);
create policy materiais_familia_insert on public.materiais for insert to authenticated with check (
  exists (select 1 from public.pacientes p where p.id = paciente_id and p.familia_id = (select auth.uid()))
);
create policy materiais_familia_update on public.materiais for update to authenticated using (
  exists (select 1 from public.pacientes p where p.id = paciente_id and p.familia_id = (select auth.uid()))
) with check (
  exists (select 1 from public.pacientes p where p.id = paciente_id and p.familia_id = (select auth.uid()))
);

create policy consumos_material_participantes_select on public.consumos_material for select to authenticated using (
  profissional_id = (select auth.uid()) or exists (
    select 1 from public.materiais m join public.pacientes p on p.id = m.paciente_id
    where m.id = material_id and p.familia_id = (select auth.uid())
  )
);
create policy alertas_materiais_familia_select on public.alertas_materiais for select to authenticated using (
  exists (
    select 1 from public.materiais m join public.pacientes p on p.id = m.paciente_id
    where m.id = material_id and p.familia_id = (select auth.uid())
  )
);
create policy alertas_materiais_familia_update on public.alertas_materiais for update to authenticated using (
  exists (
    select 1 from public.materiais m join public.pacientes p on p.id = m.paciente_id
    where m.id = material_id and p.familia_id = (select auth.uid())
  )
);

grant select, insert, update on public.materiais to authenticated;
grant select on public.consumos_material to authenticated;
grant select, update on public.alertas_materiais to authenticated;
grant all on public.materiais, public.consumos_material, public.alertas_materiais to service_role;

create or replace function public.registrar_consumo_material(
  p_material_id uuid,
  p_plantao_id uuid,
  p_quantidade numeric
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_usuario_id uuid := auth.uid();
  v_material public.materiais%rowtype;
  v_consumido numeric;
  v_id uuid;
begin
  if v_usuario_id is null or p_quantidade <= 0 then
    raise exception 'consumo invalido' using errcode = '22023';
  end if;
  select * into v_material from public.materiais where id = p_material_id and deletado_em is null for update;
  if not found then raise exception 'material nao encontrado' using errcode = 'P0002'; end if;
  if not exists (
    select 1 from public.plantoes pl where pl.id = p_plantao_id
      and pl.paciente_id = v_material.paciente_id and pl.profissional_id = v_usuario_id
      and pl.status = 'em_andamento'
  ) then
    raise exception 'plantao nao autorizado' using errcode = '42501';
  end if;
  select coalesce(sum(quantidade_consumida), 0) into v_consumido
  from public.consumos_material where material_id = p_material_id;
  if v_consumido + p_quantidade > v_material.quantidade then
    raise exception 'estoque insuficiente' using errcode = '23514';
  end if;
  insert into public.consumos_material (
    material_id, plantao_id, profissional_id, quantidade_consumida
  ) values (p_material_id, p_plantao_id, v_usuario_id, p_quantidade)
  returning id into v_id;
  return v_id;
end;
$$;

revoke all on function public.registrar_consumo_material(uuid, uuid, numeric) from public, anon;
grant execute on function public.registrar_consumo_material(uuid, uuid, numeric) to authenticated;
