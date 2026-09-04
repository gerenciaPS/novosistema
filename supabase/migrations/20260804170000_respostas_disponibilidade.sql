-- Registra a resposta recebida e transforma apenas escolhas confirmadas pelo gestor em convites pendentes.

create table public.respostas_disponibilidade_escala (
  id uuid primary key default gen_random_uuid(),
  gestor_id uuid not null references public.usuarios(id),
  profissional_id uuid not null references public.usuarios(id),
  pagador_escala_id uuid not null references public.pagadores_escala(id),
  mes_referencia date not null check (mes_referencia = date_trunc('month', mes_referencia)::date),
  texto_resposta text not null default '' check (length(texto_resposta) <= 5000),
  criado_em timestamptz not null default now()
);

create table public.itens_disponibilidade_escala (
  id uuid primary key default gen_random_uuid(),
  resposta_id uuid not null references public.respostas_disponibilidade_escala(id) on delete cascade,
  espaco_id uuid not null references public.espacos_escala(id),
  plantao_id uuid not null references public.plantoes(id),
  criado_em timestamptz not null default now(),
  unique (resposta_id, espaco_id)
);

create index respostas_disponibilidade_consulta_idx
on public.respostas_disponibilidade_escala (pagador_escala_id, mes_referencia, profissional_id);

alter table public.respostas_disponibilidade_escala enable row level security;
alter table public.itens_disponibilidade_escala enable row level security;

create policy respostas_disponibilidade_gestor_select
on public.respostas_disponibilidade_escala for select to authenticated
using (
  gestor_id = (select auth.uid())
  or exists (select 1 from public.usuarios u where u.id = (select auth.uid()) and u.tipo = 'admin')
);

create policy itens_disponibilidade_gestor_select
on public.itens_disponibilidade_escala for select to authenticated
using (exists (
  select 1 from public.respostas_disponibilidade_escala r
  where r.id = resposta_id and (
    r.gestor_id = (select auth.uid())
    or exists (select 1 from public.usuarios u where u.id = (select auth.uid()) and u.tipo = 'admin')
  )
));

revoke all on public.respostas_disponibilidade_escala,
  public.itens_disponibilidade_escala from public, anon, authenticated;
grant select on public.respostas_disponibilidade_escala,
  public.itens_disponibilidade_escala to authenticated;
grant all on public.respostas_disponibilidade_escala,
  public.itens_disponibilidade_escala to service_role;

create function public.registrar_disponibilidade_gestor(
  p_pagador_id uuid,
  p_mes date,
  p_profissional_id uuid,
  p_texto_resposta text,
  p_espaco_ids uuid[],
  p_aceitar_risco_duracao boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_ator uuid := auth.uid();
  v_tipo varchar;
  v_resposta_id uuid;
  v_espaco_id uuid;
  v_plantao_id uuid;
  v_quantidade integer := 0;
begin
  select tipo into v_tipo from public.usuarios where id = v_ator and deletado_em is null;
  if v_tipo not in ('gestor_escala', 'admin') then
    raise exception 'gestor_nao_autorizado' using errcode = '42501';
  end if;
  if p_mes <> date_trunc('month', p_mes)::date then
    raise exception 'mes_referencia_invalido' using errcode = 'P0001';
  end if;
  if coalesce(array_length(p_espaco_ids, 1), 0) = 0 then
    raise exception 'selecione_ao_menos_um_espaco' using errcode = 'P0001';
  end if;
  if not public.plantao_profissional_elegivel(p_profissional_id) then
    raise exception 'profissional_nao_encontrado' using errcode = 'P0002';
  end if;
  if exists (
    select 1 from unnest(p_espaco_ids) selected(id)
    left join public.espacos_escala e on e.id = selected.id
    left join public.escalas_assistencia a on a.id = e.escala_id
    where e.id is null
      or a.pagador_escala_id <> p_pagador_id
      or (e.inicio at time zone 'America/Sao_Paulo')::date < p_mes
      or (e.inicio at time zone 'America/Sao_Paulo')::date >= (p_mes + interval '1 month')::date
      or (
        v_tipo = 'gestor_escala' and not exists (
          select 1 from public.vinculos_gestor_familia v
          where v.gestor_id = v_ator and v.familia_id = e.familia_id and v.status = 'ativo'
        )
      )
  ) then
    raise exception 'espaco_fora_do_fechamento' using errcode = '42501';
  end if;

  insert into public.respostas_disponibilidade_escala (
    gestor_id, profissional_id, pagador_escala_id, mes_referencia, texto_resposta
  ) values (
    v_ator, p_profissional_id, p_pagador_id, p_mes, coalesce(p_texto_resposta, '')
  ) returning id into v_resposta_id;

  for v_espaco_id in select distinct unnest(p_espaco_ids) loop
    v_plantao_id := public.criar_convite_gestor_espaco(
      v_espaco_id, p_profissional_id, p_aceitar_risco_duracao
    );
    insert into public.itens_disponibilidade_escala (resposta_id, espaco_id, plantao_id)
    values (v_resposta_id, v_espaco_id, v_plantao_id);
    v_quantidade := v_quantidade + 1;
  end loop;

  return jsonb_build_object(
    'respostaId', v_resposta_id,
    'quantidadeConvites', v_quantidade,
    'status', 'convites_nao_confirmados'
  );
end;
$$;

revoke all on function public.registrar_disponibilidade_gestor(
  uuid, date, uuid, text, uuid[], boolean
) from public, anon;
grant execute on function public.registrar_disponibilidade_gestor(
  uuid, date, uuid, text, uuid[], boolean
) to authenticated;
