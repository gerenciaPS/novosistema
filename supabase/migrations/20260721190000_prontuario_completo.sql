-- Modulo 07: evolui o prontuario minimo para registro estruturado por tipo.

alter table public.prontuarios_minimos
  add column tipo varchar(10),
  add column variacao_pediatrica boolean not null default false,
  add column completo boolean not null default false,
  add column assinado_em timestamptz;

update public.prontuarios_minimos pr
set
  tipo = pa.tipo_prontuario,
  variacao_pediatrica = pa.data_nascimento > (current_date - interval '18 years')
from public.pacientes pa
where pa.id = pr.paciente_id;

alter table public.prontuarios_minimos
  alter column tipo set not null,
  add constraint prontuarios_minimos_tipo_check check (tipo in ('tipo1', 'tipo2', 'tipo3'));

create or replace function public.definir_tipo_prontuario()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  select
    pa.tipo_prontuario,
    pa.data_nascimento > (current_date - interval '18 years')
  into new.tipo, new.variacao_pediatrica
  from public.pacientes pa
  where pa.id = new.paciente_id;
  return new;
end;
$$;

create trigger prontuarios_minimos_definir_tipo
before insert on public.prontuarios_minimos
for each row execute function public.definir_tipo_prontuario();

create table public.prontuarios_tipo1 (
  prontuario_id uuid primary key references public.prontuarios_minimos(id) on delete cascade,
  estado_geral text not null default '',
  nivel_consciencia varchar(50) not null default '',
  humor varchar(50) not null default '',
  seguranca_ambiente jsonb not null default '[]'::jsonb,
  risco_queda varchar(20) not null default '',
  avds jsonb not null default '[]'::jsonb,
  atividades_realizadas text not null default '',
  confirmacao_tecnica boolean not null default false
);

create table public.prontuarios_tipo2 (
  prontuario_id uuid primary key references public.prontuarios_minimos(id) on delete cascade,
  estado_geral_inicial text not null default '',
  mobilidade varchar(100) not null default '',
  higiene jsonb not null default '[]'::jsonb,
  conforto jsonb not null default '[]'::jsonb,
  integridade_pele text not null default '',
  alimentacao_hidratacao jsonb not null default '[]'::jsonb,
  medicacoes jsonb not null default '[]'::jsonb,
  eliminacoes jsonb not null default '[]'::jsonb,
  sinais_vitais jsonb not null default '{}'::jsonb,
  sono text not null default '',
  orientacoes_proximo_plantao text not null default ''
);

create table public.prontuarios_tipo3 (
  prontuario_id uuid primary key references public.prontuarios_minimos(id) on delete cascade,
  estado_clinico text not null default '',
  suporte_vital jsonb not null default '[]'::jsonb,
  dispositivos jsonb not null default '[]'::jsonb,
  procedimentos jsonb not null default '[]'::jsonb,
  pa_sistolica integer,
  pa_diastolica integer,
  fc integer,
  fr integer,
  temperatura numeric(4,1),
  saturacao_o2 integer,
  glicemia integer,
  nutricao text not null default '',
  eliminacoes jsonb not null default '[]'::jsonb,
  integridade_pele text not null default '',
  intercorrencias_criticas text not null default '',
  conduta_clinica text not null default '',
  comunicacao_medico text not null default '',
  constraint prontuario_tipo3_pa_sistolica_check check (pa_sistolica is null or pa_sistolica between 40 and 300),
  constraint prontuario_tipo3_pa_diastolica_check check (pa_diastolica is null or pa_diastolica between 20 and 200),
  constraint prontuario_tipo3_fc_check check (fc is null or fc between 20 and 250),
  constraint prontuario_tipo3_fr_check check (fr is null or fr between 5 and 80),
  constraint prontuario_tipo3_temperatura_check check (temperatura is null or temperatura between 30 and 45),
  constraint prontuario_tipo3_saturacao_check check (saturacao_o2 is null or saturacao_o2 between 50 and 100),
  constraint prontuario_tipo3_glicemia_check check (glicemia is null or glicemia between 20 and 800)
);

create table public.prontuarios_pediatricos (
  prontuario_id uuid primary key references public.prontuarios_minimos(id) on delete cascade,
  orientacoes_responsavel text not null default '',
  alertas_pediatricos jsonb not null default '{}'::jsonb,
  materiais_educativos jsonb not null default '[]'::jsonb
);

create or replace function public.validar_prontuario_completo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_estruturado_completo boolean := false;
  v_pediatrico_completo boolean := true;
begin
  if new.status <> 'finalizado' or old.status = 'finalizado' then
    return new;
  end if;

  if new.tipo = 'tipo1' then
    select char_length(trim(t.estado_geral)) >= 10
      and char_length(trim(t.atividades_realizadas)) >= 5
      and t.confirmacao_tecnica
    into v_estruturado_completo
    from public.prontuarios_tipo1 t where t.prontuario_id = new.id;
  elsif new.tipo = 'tipo2' then
    select char_length(trim(t.estado_geral_inicial)) >= 10
      and char_length(trim(t.mobilidade)) >= 2
      and char_length(trim(t.integridade_pele)) >= 2
    into v_estruturado_completo
    from public.prontuarios_tipo2 t where t.prontuario_id = new.id;
  elsif new.tipo = 'tipo3' then
    select char_length(trim(t.estado_clinico)) >= 10
      and char_length(trim(t.conduta_clinica)) >= 5
      and t.pa_sistolica is not null and t.pa_diastolica is not null
      and t.fc is not null and t.fr is not null and t.temperatura is not null
      and t.saturacao_o2 is not null and t.glicemia is not null
    into v_estruturado_completo
    from public.prontuarios_tipo3 t where t.prontuario_id = new.id;
  end if;

  if new.variacao_pediatrica then
    select char_length(trim(p.orientacoes_responsavel)) >= 10
    into v_pediatrico_completo
    from public.prontuarios_pediatricos p where p.prontuario_id = new.id;
  end if;

  if char_length(trim(new.descricao_cuidado)) < 10
    or not new.tarefas_executadas
    or not coalesce(v_estruturado_completo, false)
    or not coalesce(v_pediatrico_completo, false)
  then
    raise exception 'prontuario completo pendente' using errcode = 'P0001';
  end if;

  new.completo := true;
  new.assinado_em := coalesce(new.assinado_em, new.finalizado_em);
  return new;
end;
$$;

create trigger prontuarios_minimos_validar_finalizacao
before update of status on public.prontuarios_minimos
for each row execute function public.validar_prontuario_completo();

alter table public.prontuarios_tipo1 enable row level security;
alter table public.prontuarios_tipo2 enable row level security;
alter table public.prontuarios_tipo3 enable row level security;
alter table public.prontuarios_pediatricos enable row level security;

create policy prontuario_tipo1_participantes_select on public.prontuarios_tipo1
for select to authenticated using (exists (
  select 1 from public.prontuarios_minimos pr join public.plantoes pl on pl.id = pr.plantao_id
  where pr.id = prontuarios_tipo1.prontuario_id
    and (pl.familia_id = (select auth.uid()) or pl.profissional_id = (select auth.uid()))
));
create policy prontuario_tipo2_participantes_select on public.prontuarios_tipo2
for select to authenticated using (exists (
  select 1 from public.prontuarios_minimos pr join public.plantoes pl on pl.id = pr.plantao_id
  where pr.id = prontuarios_tipo2.prontuario_id
    and (pl.familia_id = (select auth.uid()) or pl.profissional_id = (select auth.uid()))
));
create policy prontuario_tipo3_participantes_select on public.prontuarios_tipo3
for select to authenticated using (exists (
  select 1 from public.prontuarios_minimos pr join public.plantoes pl on pl.id = pr.plantao_id
  where pr.id = prontuarios_tipo3.prontuario_id
    and (pl.familia_id = (select auth.uid()) or pl.profissional_id = (select auth.uid()))
));
create policy prontuario_pediatrico_participantes_select on public.prontuarios_pediatricos
for select to authenticated using (exists (
  select 1 from public.prontuarios_minimos pr join public.plantoes pl on pl.id = pr.plantao_id
  where pr.id = prontuarios_pediatricos.prontuario_id
    and (pl.familia_id = (select auth.uid()) or pl.profissional_id = (select auth.uid()))
));

grant select, insert, update on public.prontuarios_tipo1 to authenticated;
grant select, insert, update on public.prontuarios_tipo2 to authenticated;
grant select, insert, update on public.prontuarios_tipo3 to authenticated;
grant select, insert, update on public.prontuarios_pediatricos to authenticated;
grant all on public.prontuarios_tipo1, public.prontuarios_tipo2,
  public.prontuarios_tipo3, public.prontuarios_pediatricos to service_role;
