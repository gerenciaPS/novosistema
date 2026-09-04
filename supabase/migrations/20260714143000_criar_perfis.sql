-- Modulo 02: perfis de familia e profissional com CPF unico no sistema.

create table public.cpfs_usuarios (
  usuario_id uuid primary key references public.usuarios(id) on delete cascade,
  cpf char(11) not null unique check (cpf ~ '^[0-9]{11}$'),
  criado_em timestamptz not null default now(),
  unique (usuario_id, cpf)
);

create table public.perfis_familia (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null unique references public.usuarios(id) on delete cascade,
  cpf char(11) not null,
  nome_completo varchar(150) not null,
  rg varchar(30) not null,
  data_nascimento date not null,
  telefone varchar(13) not null,
  cep char(8) not null,
  logradouro varchar(150) not null,
  numero varchar(20) not null,
  complemento varchar(100),
  bairro varchar(100) not null,
  cidade varchar(100) not null,
  uf char(2) not null check (uf ~ '^[A-Z]{2}$'),
  nome_pai varchar(150) not null,
  nome_mae varchar(150) not null,
  contato_emergencia_1_nome varchar(150) not null,
  contato_emergencia_1_telefone varchar(13) not null,
  contato_emergencia_2_nome varchar(150) not null,
  contato_emergencia_2_telefone varchar(13) not null,
  como_ficou_sabendo varchar(30) not null check (
    como_ficou_sabendo in ('indicacao', 'redes_sociais', 'busca_internet', 'profissional_saude', 'outro')
  ),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  foreign key (usuario_id, cpf) references public.cpfs_usuarios(usuario_id, cpf)
);

create table public.perfis_profissional (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null unique references public.usuarios(id) on delete cascade,
  cpf char(11) not null,
  nome_completo varchar(150),
  rg varchar(30),
  data_nascimento date,
  telefone varchar(13),
  cep char(8),
  logradouro varchar(150),
  numero varchar(20),
  complemento varchar(100),
  bairro varchar(100),
  cidade varchar(100),
  uf char(2) check (uf is null or uf ~ '^[A-Z]{2}$'),
  registro_profissional varchar(50),
  conselho varchar(30),
  uf_conselho char(2),
  especialidade varchar(50),
  experiencia_anos integer check (experiencia_anos is null or experiencia_anos >= 0),
  cursos text[] not null default '{}',
  especializacoes text[] not null default '{}',
  foto_url text,
  video_apresentacao_url text,
  bio text check (bio is null or char_length(bio) between 100 and 1000),
  valor_hora numeric(10,2) check (valor_hora is null or valor_hora >= 0),
  valor_plantao numeric(10,2) check (valor_plantao is null or valor_plantao >= 0),
  raio_atuacao_km integer check (raio_atuacao_km is null or raio_atuacao_km between 1 and 200),
  disponibilidade jsonb not null default '[]'::jsonb,
  score numeric(3,2) not null default 0,
  selo_presenca varchar(10) check (selo_presenca in ('bronze', 'prata', 'ouro')),
  total_plantoes integer not null default 0,
  asaas_wallet_id varchar(100),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  foreign key (usuario_id, cpf) references public.cpfs_usuarios(usuario_id, cpf)
);

create trigger perfis_familia_atualizar_timestamp
before update on public.perfis_familia
for each row execute function public.atualizar_timestamp();

create trigger perfis_profissional_atualizar_timestamp
before update on public.perfis_profissional
for each row execute function public.atualizar_timestamp();

alter table public.cpfs_usuarios enable row level security;
alter table public.perfis_familia enable row level security;
alter table public.perfis_profissional enable row level security;

revoke all on public.cpfs_usuarios, public.perfis_familia, public.perfis_profissional
from public, anon, authenticated;
grant all on public.cpfs_usuarios, public.perfis_familia, public.perfis_profissional to service_role;

create or replace function public.salvar_perfil_familia(
  p_usuario_id uuid,
  p_cpf char(11),
  p_nome_completo varchar,
  p_rg varchar,
  p_data_nascimento date,
  p_telefone varchar,
  p_cep char(8),
  p_logradouro varchar,
  p_numero varchar,
  p_complemento varchar,
  p_bairro varchar,
  p_cidade varchar,
  p_uf char(2),
  p_nome_pai varchar,
  p_nome_mae varchar,
  p_contato_1_nome varchar,
  p_contato_1_telefone varchar,
  p_contato_2_nome varchar,
  p_contato_2_telefone varchar,
  p_como_ficou_sabendo varchar
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not exists (
    select 1 from public.usuarios where id = p_usuario_id and tipo = 'familia' and deletado_em is null
  ) then
    raise exception 'usuario nao autorizado para perfil familiar' using errcode = '42501';
  end if;

  insert into public.cpfs_usuarios (usuario_id, cpf)
  values (p_usuario_id, p_cpf)
  on conflict (usuario_id) do update set cpf = excluded.cpf;

  insert into public.perfis_familia (
    usuario_id, cpf, nome_completo, rg, data_nascimento, telefone, cep, logradouro, numero,
    complemento, bairro, cidade, uf, nome_pai, nome_mae, contato_emergencia_1_nome,
    contato_emergencia_1_telefone, contato_emergencia_2_nome,
    contato_emergencia_2_telefone, como_ficou_sabendo
  ) values (
    p_usuario_id, p_cpf, p_nome_completo, p_rg, p_data_nascimento, p_telefone, p_cep,
    p_logradouro, p_numero, nullif(p_complemento, ''), p_bairro, p_cidade, p_uf, p_nome_pai,
    p_nome_mae, p_contato_1_nome, p_contato_1_telefone, p_contato_2_nome,
    p_contato_2_telefone, p_como_ficou_sabendo
  )
  on conflict (usuario_id) do update set
    cpf = excluded.cpf,
    nome_completo = excluded.nome_completo,
    rg = excluded.rg,
    data_nascimento = excluded.data_nascimento,
    telefone = excluded.telefone,
    cep = excluded.cep,
    logradouro = excluded.logradouro,
    numero = excluded.numero,
    complemento = excluded.complemento,
    bairro = excluded.bairro,
    cidade = excluded.cidade,
    uf = excluded.uf,
    nome_pai = excluded.nome_pai,
    nome_mae = excluded.nome_mae,
    contato_emergencia_1_nome = excluded.contato_emergencia_1_nome,
    contato_emergencia_1_telefone = excluded.contato_emergencia_1_telefone,
    contato_emergencia_2_nome = excluded.contato_emergencia_2_nome,
    contato_emergencia_2_telefone = excluded.contato_emergencia_2_telefone,
    como_ficou_sabendo = excluded.como_ficou_sabendo;

  update public.usuarios set perfil_completo = true where id = p_usuario_id;
end;
$$;

revoke all on function public.salvar_perfil_familia(
  uuid, char, varchar, varchar, date, varchar, char, varchar, varchar, varchar, varchar, varchar,
  char, varchar, varchar, varchar, varchar, varchar, varchar, varchar
) from public, anon, authenticated;
grant execute on function public.salvar_perfil_familia(
  uuid, char, varchar, varchar, date, varchar, char, varchar, varchar, varchar, varchar, varchar,
  char, varchar, varchar, varchar, varchar, varchar, varchar, varchar
) to service_role;
