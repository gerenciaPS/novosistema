-- Uma pessoa assistida pode ter somente uma configuracao de escala ativa por periodo.
-- A grade pode conter varios turnos e profissionais, mas eles pertencem a essa unica escala.

create or replace function public.validar_exclusividade_escala_periodo()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if new.status <> 'ativa' then
    return new;
  end if;

  perform pg_advisory_xact_lock(hashtextextended(new.paciente_id::text, 240024));

  if exists (
    select 1
    from public.escalas_assistencia e
    where e.paciente_id = new.paciente_id
      and e.status = 'ativa'
      and e.id is distinct from new.id
      and daterange(e.data_inicio, coalesce(e.data_fim + 1, 'infinity'::date), '[)')
          && daterange(new.data_inicio, coalesce(new.data_fim + 1, 'infinity'::date), '[)')
  ) then
    raise exception 'escala_periodo_sobreposto' using errcode = 'P0001';
  end if;

  return new;
end;
$$;

drop trigger if exists escalas_assistencia_validar_24h on public.escalas_assistencia;
drop trigger if exists escalas_assistencia_validar_periodo on public.escalas_assistencia;
create trigger escalas_assistencia_validar_periodo
before insert or update of paciente_id, data_inicio, data_fim, status
on public.escalas_assistencia
for each row execute function public.validar_exclusividade_escala_periodo();

create or replace function public.encerrar_escala_assistencia(
  p_escala_id uuid,
  p_paciente_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_familia_id uuid := auth.uid();
  v_escala public.escalas_assistencia%rowtype;
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  v_corte date;
  v_corte_instante timestamptz;
begin
  select * into v_escala
  from public.escalas_assistencia
  where id = p_escala_id
    and paciente_id = p_paciente_id
    and familia_id = v_familia_id
  for update;

  if not found then
    raise exception 'escala_nao_encontrada' using errcode = 'P0002';
  end if;
  if v_escala.status = 'encerrada' then
    return v_escala.id;
  end if;

  v_corte := greatest(v_hoje, v_escala.data_inicio);
  v_corte_instante := v_corte::timestamp at time zone 'America/Sao_Paulo';

  if exists (
    select 1
    from public.plantoes p
    join public.espacos_escala e on e.id = p.espaco_escala_id
    where e.escala_id = v_escala.id
      and e.inicio >= v_corte_instante
      and p.deletado_em is null
      and p.status in ('agendado', 'em_andamento')
  ) then
    raise exception 'escala_com_profissionais' using errcode = 'P0001';
  end if;

  update public.plantoes p
  set status = 'cancelado'
  from public.espacos_escala e
  where p.espaco_escala_id = e.id
    and e.escala_id = v_escala.id
    and e.inicio >= v_corte_instante
    and p.deletado_em is null
    and p.status in ('vago', 'convite_enviado', 'interesse_manifestado', 'em_negociacao');

  delete from public.itens_disponibilidade_escala item
  using public.espacos_escala e
  where item.espaco_id = e.id
    and e.escala_id = v_escala.id
    and e.inicio >= v_corte_instante;

  delete from public.espacos_escala
  where escala_id = v_escala.id and inicio >= v_corte_instante;

  update public.escala_participantes
  set status = 'encerrado',
      fim_vigencia = greatest(inicio_vigencia, v_corte - 1)
  where escala_id = v_escala.id and status = 'ativo';

  update public.escalas_assistencia
  set status = 'encerrada',
      data_fim = case
        when v_corte > data_inicio then least(coalesce(data_fim, v_corte - 1), v_corte - 1)
        else data_inicio
      end
  where id = v_escala.id;

  return v_escala.id;
end;
$$;

revoke all on function public.encerrar_escala_assistencia(uuid, uuid) from public, anon;
grant execute on function public.encerrar_escala_assistencia(uuid, uuid) to authenticated;
grant execute on function public.encerrar_escala_assistencia(uuid, uuid) to service_role;
