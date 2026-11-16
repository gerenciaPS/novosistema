-- Cadastros operacionais da empresa. Estes registros podem existir sem conta de acesso.

create table public.familias_empresa (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid unique references public.usuarios(id) on delete set null,
  nome_responsavel varchar(160) not null,
  cpf char(11) unique check (cpf is null or cpf ~ '^[0-9]{11}$'),
  telefone varchar(13) not null check (telefone ~ '^\d{10,13}$'),
  email varchar(200),
  parentesco varchar(80),
  cep char(8) check (cep is null or cep ~ '^\d{8}$'),
  logradouro varchar(200),
  numero varchar(30),
  complemento varchar(200),
  bairro varchar(200),
  cidade varchar(200),
  uf char(2) check (uf is null or uf ~ '^[A-Z]{2}$'),
  observacoes text not null default '' check (length(observacoes) <= 2000),
  ativo boolean not null default true,
  criado_por uuid not null references public.usuarios(id),
  atualizado_por uuid not null references public.usuarios(id),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

comment on table public.familias_empresa is
  'Familias e responsaveis cadastrados presencialmente pela empresa, sem login obrigatorio.';
comment on column public.familias_empresa.usuario_id is
  'Vinculo futuro e opcional com uma conta familiar, sem perda do historico operacional.';

create table public.clientes_assistidos_empresa (
  id uuid primary key default gen_random_uuid(),
  familia_empresa_id uuid not null references public.familias_empresa(id) on delete restrict,
  paciente_id uuid unique references public.pacientes(id) on delete set null,
  nome_completo varchar(160) not null,
  cpf char(11) unique check (cpf is null or cpf ~ '^[0-9]{11}$'),
  data_nascimento date,
  sexo varchar(20) not null default 'nao_informado'
    check (sexo in ('feminino', 'masculino', 'nao_informado')),
  telefone varchar(13) check (telefone is null or telefone ~ '^\d{10,13}$'),
  cep char(8) check (cep is null or cep ~ '^\d{8}$'),
  logradouro varchar(200),
  numero varchar(30),
  complemento varchar(200),
  bairro varchar(200),
  cidade varchar(200),
  uf char(2) check (uf is null or uf ~ '^[A-Z]{2}$'),
  necessidades_cuidado text not null default '' check (length(necessidades_cuidado) <= 4000),
  observacoes text not null default '' check (length(observacoes) <= 2000),
  ativo boolean not null default true,
  criado_por uuid not null references public.usuarios(id),
  atualizado_por uuid not null references public.usuarios(id),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

comment on table public.clientes_assistidos_empresa is
  'Clientes assistidos vinculados ao responsavel operacional da empresa.';
comment on column public.clientes_assistidos_empresa.paciente_id is
  'Vinculo futuro e opcional com o paciente da plataforma, preservando o cadastro presencial.';

create index familias_empresa_nome_idx on public.familias_empresa (ativo, nome_responsavel);
create index clientes_empresa_familia_idx
on public.clientes_assistidos_empresa (familia_empresa_id, ativo, nome_completo);

create trigger familias_empresa_atualizar_timestamp
before update on public.familias_empresa
for each row execute function public.atualizar_timestamp();
create trigger clientes_empresa_atualizar_timestamp
before update on public.clientes_assistidos_empresa
for each row execute function public.atualizar_timestamp();

alter table public.familias_empresa enable row level security;
alter table public.clientes_assistidos_empresa enable row level security;

create policy familias_empresa_gestores_select on public.familias_empresa
for select to authenticated using (public.usuario_pode_gerir_admissoes());
create policy familias_empresa_gestores_insert on public.familias_empresa
for insert to authenticated with check (public.usuario_pode_gerir_admissoes());
create policy familias_empresa_gestores_update on public.familias_empresa
for update to authenticated using (public.usuario_pode_gerir_admissoes())
with check (public.usuario_pode_gerir_admissoes());

create policy clientes_empresa_gestores_select on public.clientes_assistidos_empresa
for select to authenticated using (public.usuario_pode_gerir_admissoes());
create policy clientes_empresa_gestores_insert on public.clientes_assistidos_empresa
for insert to authenticated with check (public.usuario_pode_gerir_admissoes());
create policy clientes_empresa_gestores_update on public.clientes_assistidos_empresa
for update to authenticated using (public.usuario_pode_gerir_admissoes())
with check (public.usuario_pode_gerir_admissoes());

revoke all on public.familias_empresa, public.clientes_assistidos_empresa
from public, anon, authenticated;
grant select, insert, update on public.familias_empresa, public.clientes_assistidos_empresa
to authenticated;
grant all on public.familias_empresa, public.clientes_assistidos_empresa to service_role;
