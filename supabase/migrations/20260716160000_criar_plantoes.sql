-- Modulo 05: plantoes, convites, interesses, negociacoes e aceite de risco trabalhista.

create table public.plantoes (
  id uuid primary key default gen_random_uuid(),
  familia_id uuid not null references public.usuarios(id) on delete cascade,
  paciente_id uuid not null references public.pacientes(id),
  profissional_id uuid references public.usuarios(id),
  tipo_solicitacao varchar(20) not null check (tipo_solicitacao in ('convite_direto', 'demanda_aberta')),
  modo_escala varchar(20) not null check (modo_escala in ('inteligente', 'livre', 'rapida', 'customizada')),
  status varchar(30) not null check (status in (
    'vago',
    'convite_enviado',
    'interesse_manifestado',
    'em_negociacao',
    'agendado',
    'em_andamento',
    'finalizado',
    'cancelado',
    'recusado',
    'expirado',
    'sem_acordo'
  )),
  inicio timestamptz not null,
  fim timestamptz not null,
  duracao_horas numeric(4,2) generated always as (extract(epoch from (fim - inicio)) / 3600) stored,
  valor_bruto numeric(10,2) not null check (valor_bruto >= 0),
  taxa_plataforma numeric(10,2) not null check (taxa_plataforma >= 0),
  valor_liquido numeric(10,2) not null check (valor_liquido >= 0),
  alerta_trabalhista boolean not null default false,
  aceite_risco_id uuid,
  asaas_cobranca_id varchar(100),
  asaas_external_reference varchar(100) unique,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  deletado_em timestamptz,
  constraint plantoes_fim_apos_inicio check (fim > inicio),
  constraint plantoes_duracao_max check (extract(epoch from (fim - inicio)) / 3600 <= 24),
  constraint plantoes_convite_tem_profissional check (
    tipo_solicitacao <> 'convite_direto' or profissional_id is not null
  ),
  constraint plantoes_agendado_tem_profissional check (
    status <> 'agendado' or profissional_id is not null
  )
);

create table public.convites_plantao (
  id uuid primary key default gen_random_uuid(),
  plantao_id uuid not null references public.plantoes(id) on delete cascade,
  profissional_id uuid not null references public.usuarios(id),
  status varchar(20) not null check (status in ('enviado', 'visualizado', 'aceito', 'recusado', 'expirado')),
  enviado_em timestamptz not null default now(),
  visualizado_em timestamptz,
  respondido_em timestamptz,
  expira_em timestamptz,
  unique (plantao_id, profissional_id)
);

create table public.interesses_plantao (
  id uuid primary key default gen_random_uuid(),
  plantao_id uuid not null references public.plantoes(id) on delete cascade,
  profissional_id uuid not null references public.usuarios(id),
  status varchar(20) not null check (status in ('manifestado', 'selecionado', 'nao_selecionado', 'cancelado')),
  mensagem text,
  manifestado_em timestamptz not null default now(),
  respondido_em timestamptz,
  unique (plantao_id, profissional_id)
);

create table public.negociacoes_plantao (
  id uuid primary key default gen_random_uuid(),
  plantao_id uuid not null references public.plantoes(id) on delete cascade,
  rodada integer not null check (rodada between 1 and 3),
  proponente varchar(15) not null check (proponente in ('familia', 'profissional')),
  valor_proposto numeric(10,2) not null check (valor_proposto > 0),
  observacoes text,
  status varchar(20) not null check (status in ('proposta', 'aceita', 'recusada', 'contraproposta')),
  criado_em timestamptz not null default now(),
  unique (plantao_id, rodada, proponente)
);

create table public.aceites_risco_trabalhista (
  id uuid primary key default gen_random_uuid(),
  plantao_id uuid not null unique references public.plantoes(id) on delete cascade,
  familia_id uuid not null references public.usuarios(id),
  motivo varchar(80) not null,
  detalhes jsonb not null default '{}'::jsonb,
  aceito_em timestamptz not null default now()
);

alter table public.plantoes
add constraint plantoes_aceite_risco_fk
foreign key (aceite_risco_id) references public.aceites_risco_trabalhista(id);

create index plantoes_familia_status_idx
on public.plantoes (familia_id, status, inicio)
where deletado_em is null;

create index plantoes_profissional_status_idx
on public.plantoes (profissional_id, status, inicio)
where deletado_em is null and profissional_id is not null;

create index plantoes_demanda_aberta_idx
on public.plantoes (inicio)
where deletado_em is null and tipo_solicitacao = 'demanda_aberta' and status in ('vago', 'interesse_manifestado');

create index convites_plantao_profissional_idx on public.convites_plantao (profissional_id, status);
create index interesses_plantao_profissional_idx on public.interesses_plantao (profissional_id, status);
create index negociacoes_plantao_plantao_idx on public.negociacoes_plantao (plantao_id, rodada);

create trigger plantoes_atualizar_timestamp
before update on public.plantoes
for each row execute function public.atualizar_timestamp();

alter table public.plantoes enable row level security;
alter table public.convites_plantao enable row level security;
alter table public.interesses_plantao enable row level security;
alter table public.negociacoes_plantao enable row level security;
alter table public.aceites_risco_trabalhista enable row level security;

create policy plantoes_participantes_select
on public.plantoes for select to authenticated
using (
  deletado_em is null and (
    familia_id = (select auth.uid())
    or profissional_id = (select auth.uid())
    or (
      tipo_solicitacao = 'demanda_aberta'
      and status in ('vago', 'interesse_manifestado')
    )
  )
);

create policy plantoes_familia_insert
on public.plantoes for insert to authenticated
with check (familia_id = (select auth.uid()));

create policy plantoes_familia_update
on public.plantoes for update to authenticated
using (familia_id = (select auth.uid()) and deletado_em is null)
with check (familia_id = (select auth.uid()));

create policy convites_participantes_select
on public.convites_plantao for select to authenticated
using (
  profissional_id = (select auth.uid())
  or exists (
    select 1 from public.plantoes
    where plantoes.id = convites_plantao.plantao_id
      and plantoes.familia_id = (select auth.uid())
      and plantoes.deletado_em is null
  )
);

create policy convites_familia_insert_update
on public.convites_plantao for all to authenticated
using (
  exists (
    select 1 from public.plantoes
    where plantoes.id = convites_plantao.plantao_id
      and plantoes.familia_id = (select auth.uid())
      and plantoes.deletado_em is null
  )
)
with check (
  exists (
    select 1 from public.plantoes
    where plantoes.id = convites_plantao.plantao_id
      and plantoes.familia_id = (select auth.uid())
      and plantoes.deletado_em is null
  )
);

create policy interesses_participantes_select
on public.interesses_plantao for select to authenticated
using (
  profissional_id = (select auth.uid())
  or exists (
    select 1 from public.plantoes
    where plantoes.id = interesses_plantao.plantao_id
      and plantoes.familia_id = (select auth.uid())
      and plantoes.deletado_em is null
  )
);

create policy interesses_profissional_insert
on public.interesses_plantao for insert to authenticated
with check (profissional_id = (select auth.uid()));

create policy interesses_familia_update
on public.interesses_plantao for update to authenticated
using (
  exists (
    select 1 from public.plantoes
    where plantoes.id = interesses_plantao.plantao_id
      and plantoes.familia_id = (select auth.uid())
      and plantoes.deletado_em is null
  )
)
with check (
  exists (
    select 1 from public.plantoes
    where plantoes.id = interesses_plantao.plantao_id
      and plantoes.familia_id = (select auth.uid())
      and plantoes.deletado_em is null
  )
);

create policy negociacoes_participantes_select
on public.negociacoes_plantao for select to authenticated
using (
  exists (
    select 1 from public.plantoes
    where plantoes.id = negociacoes_plantao.plantao_id
      and plantoes.deletado_em is null
      and (
        plantoes.familia_id = (select auth.uid())
        or plantoes.profissional_id = (select auth.uid())
      )
  )
);

create policy negociacoes_participantes_insert
on public.negociacoes_plantao for insert to authenticated
with check (
  exists (
    select 1 from public.plantoes
    where plantoes.id = negociacoes_plantao.plantao_id
      and plantoes.deletado_em is null
      and (
        plantoes.familia_id = (select auth.uid())
        or plantoes.profissional_id = (select auth.uid())
      )
  )
);

create policy aceites_risco_familia_select
on public.aceites_risco_trabalhista for select to authenticated
using (familia_id = (select auth.uid()));

create policy aceites_risco_familia_insert
on public.aceites_risco_trabalhista for insert to authenticated
with check (familia_id = (select auth.uid()));

revoke all on public.plantoes, public.convites_plantao, public.interesses_plantao,
  public.negociacoes_plantao, public.aceites_risco_trabalhista
from public, anon, authenticated;

grant select, insert, update on public.plantoes to authenticated;
grant select, insert, update on public.convites_plantao to authenticated;
grant select, insert, update on public.interesses_plantao to authenticated;
grant select, insert on public.negociacoes_plantao to authenticated;
grant select, insert on public.aceites_risco_trabalhista to authenticated;
grant all on public.plantoes, public.convites_plantao, public.interesses_plantao,
  public.negociacoes_plantao, public.aceites_risco_trabalhista
to service_role;
