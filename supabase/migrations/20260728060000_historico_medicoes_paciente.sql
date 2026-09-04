-- Modulo 03: historico longitudinal de peso e altura.

create table public.medicoes_paciente (
  id uuid primary key default gen_random_uuid(),
  paciente_id uuid not null references public.pacientes(id) on delete cascade,
  medida_em date not null,
  peso numeric(5,2) check (peso is null or peso > 0 and peso <= 500),
  altura numeric(4,2) check (altura is null or altura > 0 and altura <= 3),
  observacoes varchar(500),
  criado_em timestamptz not null default now(),
  constraint medicoes_paciente_algum_valor check (peso is not null or altura is not null),
  unique (paciente_id, medida_em)
);

create index medicoes_paciente_data_idx
on public.medicoes_paciente (paciente_id, medida_em desc);

alter table public.medicoes_paciente enable row level security;

create policy medicoes_paciente_familia_select
on public.medicoes_paciente for select to authenticated
using (exists (
  select 1 from public.pacientes p
  where p.id = medicoes_paciente.paciente_id
    and p.familia_id = auth.uid() and p.deletado_em is null
));

create policy medicoes_paciente_familia_insert
on public.medicoes_paciente for insert to authenticated
with check (exists (
  select 1 from public.pacientes p
  where p.id = medicoes_paciente.paciente_id
    and p.familia_id = auth.uid() and p.deletado_em is null
    and medicoes_paciente.medida_em <= current_date
));

create policy medicoes_paciente_familia_delete
on public.medicoes_paciente for delete to authenticated
using (exists (
  select 1 from public.pacientes p
  where p.id = medicoes_paciente.paciente_id
    and p.familia_id = auth.uid() and p.deletado_em is null
));

revoke all on public.medicoes_paciente from public, anon, authenticated;
grant select, insert, delete on public.medicoes_paciente to authenticated;
grant all on public.medicoes_paciente to service_role;

insert into public.medicoes_paciente (paciente_id, medida_em, peso, altura, observacoes)
select p.id, p.criado_em::date, p.peso, p.altura, 'Medição inicial migrada do cadastro.'
from public.pacientes p
where p.deletado_em is null and (p.peso is not null or p.altura is not null)
on conflict (paciente_id, medida_em) do nothing;
