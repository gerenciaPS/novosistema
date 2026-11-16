-- Garante no aceite que uma atribuicao mensal pendente nao ultrapasse quatro
-- plantoes confirmados por profissional na mesma semana operacional.

create or replace function public.validar_limite_total_gestao_mensal()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_semana date;
  v_confirmados integer;
begin
  if new.status not in ('agendado', 'em_andamento', 'finalizado')
    or not exists (
      select 1 from public.condicoes_operacionais_plantao c where c.plantao_id = new.id
    )
    or (
      tg_op = 'UPDATE'
      and old.status in ('agendado', 'em_andamento', 'finalizado')
      and old.profissional_id is not distinct from new.profissional_id
      and old.inicio is not distinct from new.inicio
    )
  then
    return new;
  end if;

  v_semana := date_trunc('week', new.inicio at time zone 'America/Sao_Paulo')::date;
  perform pg_advisory_xact_lock(hashtextextended(
    new.profissional_id::text || ':' || v_semana::text,
    2040
  ));
  select count(*) into v_confirmados
  from public.plantoes p
  where p.id <> new.id
    and p.profissional_id = new.profissional_id
    and p.deletado_em is null
    and p.status in ('agendado', 'em_andamento', 'finalizado')
    and (p.inicio at time zone 'America/Sao_Paulo')::date >= v_semana
    and (p.inicio at time zone 'America/Sao_Paulo')::date < v_semana + 7;

  if v_confirmados >= 4 then
    raise exception 'limite_mei_total_semanal' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists plantoes_validar_limite_total_gestao_mensal on public.plantoes;
create trigger plantoes_validar_limite_total_gestao_mensal
before insert or update of status, profissional_id, inicio on public.plantoes
for each row execute function public.validar_limite_total_gestao_mensal();

revoke all on function public.validar_limite_total_gestao_mensal() from public, anon, authenticated;
