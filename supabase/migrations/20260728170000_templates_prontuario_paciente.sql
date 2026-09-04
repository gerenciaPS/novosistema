-- Modulo 07: templates familiares versionados por snapshot em cada prontuario.

create table public.templates_prontuario_paciente (
  id uuid primary key default gen_random_uuid(),
  paciente_id uuid not null unique references public.pacientes(id) on delete cascade,
  nome varchar(120) not null check (char_length(btrim(nome)) between 2 and 120),
  orientacoes_profissional text not null default '' check (
    char_length(orientacoes_profissional) <= 3000
  ),
  atividades_sugeridas jsonb not null default '[]'::jsonb check (
    jsonb_typeof(atividades_sugeridas) = 'array'
    and jsonb_array_length(atividades_sugeridas) <= 30
  ),
  campos_adicionais jsonb not null default '[]'::jsonb check (
    jsonb_typeof(campos_adicionais) = 'array'
    and jsonb_array_length(campos_adicionais) <= 20
  ),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create trigger templates_prontuario_atualizar_timestamp
before update on public.templates_prontuario_paciente
for each row execute function public.atualizar_timestamp();

alter table public.templates_prontuario_paciente enable row level security;
create policy templates_prontuario_familia_select
on public.templates_prontuario_paciente for select to authenticated
using (exists (
  select 1 from public.pacientes p
  where p.id = paciente_id and p.familia_id = (select auth.uid()) and p.deletado_em is null
));
create policy templates_prontuario_familia_insert
on public.templates_prontuario_paciente for insert to authenticated
with check (exists (
  select 1 from public.pacientes p
  where p.id = paciente_id and p.familia_id = (select auth.uid()) and p.deletado_em is null
));
create policy templates_prontuario_familia_update
on public.templates_prontuario_paciente for update to authenticated
using (exists (
  select 1 from public.pacientes p
  where p.id = paciente_id and p.familia_id = (select auth.uid()) and p.deletado_em is null
)) with check (exists (
  select 1 from public.pacientes p
  where p.id = paciente_id and p.familia_id = (select auth.uid()) and p.deletado_em is null
));
create policy templates_prontuario_familia_delete
on public.templates_prontuario_paciente for delete to authenticated
using (exists (
  select 1 from public.pacientes p
  where p.id = paciente_id and p.familia_id = (select auth.uid()) and p.deletado_em is null
));

revoke all on public.templates_prontuario_paciente from public, anon, authenticated;
grant select, insert, update, delete on public.templates_prontuario_paciente to authenticated;
grant all on public.templates_prontuario_paciente to service_role;

alter table public.prontuarios_minimos
  add column template_id uuid references public.templates_prontuario_paciente(id) on delete set null,
  add column template_snapshot jsonb,
  add column respostas_campos_template jsonb not null default '{}'::jsonb check (
    jsonb_typeof(respostas_campos_template) = 'object'
  );

create function public.snapshot_template_prontuario()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_template public.templates_prontuario_paciente%rowtype;
begin
  select * into v_template
  from public.templates_prontuario_paciente
  where paciente_id = new.paciente_id;
  if found then
    new.template_id := v_template.id;
    new.template_snapshot := jsonb_build_object(
      'nome', v_template.nome,
      'orientacoesProfissional', v_template.orientacoes_profissional,
      'atividadesSugeridas', v_template.atividades_sugeridas,
      'camposAdicionais', v_template.campos_adicionais,
      'capturadoEm', clock_timestamp()
    );
  end if;
  return new;
end;
$$;

create trigger prontuarios_minimos_snapshot_template
before insert on public.prontuarios_minimos
for each row execute function public.snapshot_template_prontuario();

create function public.validar_campos_template_prontuario()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.status = 'finalizado' and old.status <> 'finalizado' and exists (
    select 1
    from jsonb_array_elements(coalesce(new.template_snapshot -> 'camposAdicionais', '[]'::jsonb)) campo
    where coalesce((campo ->> 'obrigatorio')::boolean, false)
      and char_length(btrim(coalesce(
        new.respostas_campos_template ->> (campo ->> 'id'), ''
      ))) = 0
  ) then
    raise exception 'campos obrigatorios do template pendentes' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger prontuarios_minimos_validar_campos_template
before update of status on public.prontuarios_minimos
for each row execute function public.validar_campos_template_prontuario();

revoke all on function public.snapshot_template_prontuario()
  from public, anon, authenticated;
revoke all on function public.validar_campos_template_prontuario()
  from public, anon, authenticated;
