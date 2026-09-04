-- Modulo 03: clientes assistidos vinculados a familia, com ownership e soft delete.

create table public.pacientes (
  id uuid primary key default gen_random_uuid(),
  familia_id uuid not null references public.usuarios(id) on delete cascade,
  nome_completo varchar(200) not null,
  cpf char(11) not null unique check (cpf ~ '^[0-9]{11}$'),
  rg varchar(30) not null,
  data_nascimento date not null,
  sexo varchar(15) not null check (sexo in ('masculino', 'feminino', 'nao_informado')),
  cep char(8) not null check (cep ~ '^[0-9]{8}$'),
  logradouro varchar(200) not null,
  numero varchar(20) not null,
  complemento varchar(100),
  bairro varchar(100) not null,
  cidade varchar(100) not null,
  uf char(2) not null check (uf ~ '^[A-Z]{2}$'),
  latitude numeric(9,6) not null check (latitude between -90 and 90),
  longitude numeric(9,6) not null check (longitude between -180 and 180),
  motivo_cuidado text not null,
  diagnostico text,
  peso numeric(5,2) check (peso is null or peso > 0),
  altura numeric(4,2) check (altura is null or altura > 0),
  imc numeric(5,2) generated always as (
    case when peso is not null and altura is not null and altura > 0
      then round(peso / (altura * altura), 2)
      else null
    end
  ) stored,
  plano_saude varchar(100),
  medico_assistente varchar(200),
  alergias text,
  medicamentos_uso text,
  responsavel_nome varchar(200) not null,
  responsavel_parentesco varchar(100) not null,
  contato_emergencia_1_nome varchar(200) not null,
  contato_emergencia_1_telefone varchar(13) not null,
  contato_emergencia_2_nome varchar(200),
  contato_emergencia_2_telefone varchar(13),
  tipo_prontuario varchar(10) not null check (tipo_prontuario in ('tipo1', 'tipo2', 'tipo3')),
  foto_url text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  deletado_em timestamptz
);

create index pacientes_familia_ativos_idx
on public.pacientes (familia_id, criado_em desc)
where deletado_em is null;

create trigger pacientes_atualizar_timestamp
before update on public.pacientes
for each row execute function public.atualizar_timestamp();

alter table public.pacientes enable row level security;

create policy pacientes_familia_select
on public.pacientes for select to authenticated
using (familia_id = (select auth.uid()) and deletado_em is null);

create policy pacientes_familia_insert
on public.pacientes for insert to authenticated
with check (familia_id = (select auth.uid()));

create policy pacientes_familia_update
on public.pacientes for update to authenticated
using (familia_id = (select auth.uid()) and deletado_em is null)
with check (familia_id = (select auth.uid()));

revoke all on public.pacientes from public, anon, authenticated;
grant select, insert, update on public.pacientes to authenticated;
grant all on public.pacientes to service_role;
