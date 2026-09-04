-- Modulo 09: estrutura versionada para taxas dinamicas, ainda desativadas no MVP.

create table public.taxas_plataforma (
  id uuid primary key default gen_random_uuid(),
  selo varchar(10) not null check (selo in ('sem_selo', 'bronze', 'prata', 'ouro')),
  percentual numeric(5,4) not null check (percentual >= 0 and percentual <= 1),
  ativa boolean not null default false,
  vigente_de date not null,
  vigente_ate date,
  criado_em timestamptz not null default now(),
  constraint taxas_plataforma_vigencia_valida check (
    vigente_ate is null or vigente_ate >= vigente_de
  )
);

create unique index taxas_plataforma_ativa_selo_idx
on public.taxas_plataforma (selo)
where ativa;

create index taxas_plataforma_vigencia_idx
on public.taxas_plataforma (selo, vigente_de desc, vigente_ate);

insert into public.taxas_plataforma (selo, percentual, ativa, vigente_de) values
  ('sem_selo', 0.1500, false, current_date),
  ('bronze', 0.1500, false, current_date),
  ('prata', 0.1500, false, current_date),
  ('ouro', 0.1500, false, current_date);

alter table public.taxas_plataforma enable row level security;

create policy taxas_plataforma_leitura_autenticada
on public.taxas_plataforma for select to authenticated
using (ativa);

revoke all on table public.taxas_plataforma from anon;
grant select on table public.taxas_plataforma to authenticated;
grant all on table public.taxas_plataforma to service_role;
