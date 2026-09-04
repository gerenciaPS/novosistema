-- Modulo 10: uma unica formula autoritativa e recalculo orientado a eventos.

create or replace function public.recalcular_reputacao_profissional(
  p_profissional_id uuid
)
returns timestamptz
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_total_avaliacoes integer;
  v_media_notas numeric;
  v_consistencia numeric;
  v_total_finalizados integer;
  v_total_cancelamentos integer;
  v_tempo_medio_resposta_min integer;
  v_taxa_conclusao numeric;
  v_pontos_tempo_resposta numeric;
  v_score numeric;
  v_selo varchar(10);
  v_atualizado_em timestamptz := clock_timestamp();
begin
  if p_profissional_id is null or not exists (
    select 1
    from public.perfis_profissional
    where usuario_id = p_profissional_id
  ) then
    raise exception 'profissional nao encontrado' using errcode = 'P0002';
  end if;

  select
    count(*)::integer,
    coalesce(round(avg(a.nota), 2), 0),
    case
      when count(*) = 0 then 0
      else round(greatest(0, 5 - coalesce(stddev_pop(a.nota), 0)), 2)
    end
  into v_total_avaliacoes, v_media_notas, v_consistencia
  from public.avaliacoes a
  where a.avaliado_id = p_profissional_id
    and a.tipo = 'familia_para_profissional';

  select
    count(*) filter (where p.status = 'finalizado')::integer,
    count(*) filter (
      where p.status = 'cancelado' and p.cancelado_por = p_profissional_id
    )::integer
  into v_total_finalizados, v_total_cancelamentos
  from public.plantoes p
  where p.profissional_id = p_profissional_id
    and p.status in ('finalizado', 'cancelado');

  select round(avg(
    extract(epoch from (c.respondido_em - c.enviado_em)) / 60
  ))::integer
  into v_tempo_medio_resposta_min
  from public.convites_plantao c
  where c.profissional_id = p_profissional_id
    and c.respondido_em is not null;

  if v_total_finalizados + v_total_cancelamentos = 0 then
    v_taxa_conclusao := 0;
  else
    v_taxa_conclusao := round(
      v_total_finalizados::numeric / (v_total_finalizados + v_total_cancelamentos),
      4
    );
  end if;

  v_pontos_tempo_resposta := case
    when v_tempo_medio_resposta_min is null then 0
    when v_tempo_medio_resposta_min <= 15 then 5
    when v_tempo_medio_resposta_min >= 1440 then 0
    else round(
      5 * (1 - (v_tempo_medio_resposta_min - 15)::numeric / (1440 - 15)),
      2
    )
  end;

  v_score := round(least(5, greatest(0,
    0.6 * v_media_notas
    + 0.2 * (v_taxa_conclusao * 5)
    + 0.1 * v_pontos_tempo_resposta
    + 0.1 * v_consistencia
  )), 2);

  v_selo := case
    when v_score >= 4.8
      and v_total_avaliacoes >= 50
      and v_total_finalizados >= 100
      and v_taxa_conclusao >= 0.95
      and v_total_cancelamentos <= 1 then 'ouro'
    when v_score >= 4.5
      and v_total_avaliacoes >= 30
      and v_total_finalizados >= 50
      and v_taxa_conclusao >= 0.90
      and v_total_cancelamentos <= 2 then 'prata'
    when v_score >= 4.0
      and v_total_avaliacoes >= 10
      and v_total_finalizados >= 20
      and v_taxa_conclusao >= 0.85
      and v_total_cancelamentos <= 3 then 'bronze'
    else null
  end;

  update public.perfis_profissional
  set
    score = v_score,
    selo_presenca = v_selo,
    media_notas = v_media_notas,
    total_avaliacoes = v_total_avaliacoes,
    total_plantoes = v_total_finalizados,
    taxa_conclusao = v_taxa_conclusao,
    tempo_medio_resposta_min = v_tempo_medio_resposta_min,
    consistencia = v_consistencia,
    total_cancelamentos = v_total_cancelamentos,
    score_atualizado_em = v_atualizado_em
  where usuario_id = p_profissional_id;

  return v_atualizado_em;
end;
$$;

create or replace function public.atualizar_reputacao_apos_avaliacao()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform public.recalcular_reputacao_profissional(new.avaliado_id);
  return new;
end;
$$;

create trigger avaliacoes_recalcular_reputacao
after insert on public.avaliacoes
for each row
when (new.tipo = 'familia_para_profissional')
execute function public.atualizar_reputacao_apos_avaliacao();

create or replace function public.atualizar_reputacao_apos_plantao()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if old.profissional_id is not null
    and old.profissional_id is distinct from new.profissional_id
    and old.status in ('finalizado', 'cancelado') then
    perform public.recalcular_reputacao_profissional(old.profissional_id);
  end if;
  if new.profissional_id is not null and (
    new.status in ('finalizado', 'cancelado')
    or old.status in ('finalizado', 'cancelado')
  ) then
    perform public.recalcular_reputacao_profissional(new.profissional_id);
  end if;
  return new;
end;
$$;

create trigger plantoes_recalcular_reputacao
after update of status, cancelado_por, profissional_id on public.plantoes
for each row
when (
  old.status is distinct from new.status
  or old.cancelado_por is distinct from new.cancelado_por
  or old.profissional_id is distinct from new.profissional_id
)
execute function public.atualizar_reputacao_apos_plantao();

create or replace function public.atualizar_reputacao_apos_convite()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if tg_op = 'UPDATE'
    and old.profissional_id is distinct from new.profissional_id
    and old.respondido_em is not null then
    perform public.recalcular_reputacao_profissional(old.profissional_id);
  end if;
  if new.respondido_em is not null then
    perform public.recalcular_reputacao_profissional(new.profissional_id);
  end if;
  return new;
end;
$$;

create trigger convites_recalcular_reputacao
after insert or update of respondido_em, profissional_id on public.convites_plantao
for each row
when (new.respondido_em is not null)
execute function public.atualizar_reputacao_apos_convite();

revoke all on function public.recalcular_reputacao_profissional(uuid)
from public, anon, authenticated;
grant execute on function public.recalcular_reputacao_profissional(uuid) to service_role;

revoke all on function public.atualizar_reputacao_apos_avaliacao()
from public, anon, authenticated;
revoke all on function public.atualizar_reputacao_apos_plantao()
from public, anon, authenticated;
revoke all on function public.atualizar_reputacao_apos_convite()
from public, anon, authenticated;
