-- Modulo 10: avaliacoes bidirecionais e indicadores objetivos de reputacao.

alter table public.plantoes
  add column cancelado_por uuid references public.usuarios(id);

alter table public.perfis_profissional
  add column media_notas numeric(3,2) not null default 0 check (media_notas between 0 and 5),
  add column total_avaliacoes integer not null default 0 check (total_avaliacoes >= 0),
  add column taxa_conclusao numeric(5,4) not null default 0 check (taxa_conclusao between 0 and 1),
  add column tempo_medio_resposta_min integer check (tempo_medio_resposta_min is null or tempo_medio_resposta_min >= 0),
  add column consistencia numeric(3,2) not null default 0 check (consistencia between 0 and 5),
  add column total_cancelamentos integer not null default 0 check (total_cancelamentos >= 0),
  add column score_atualizado_em timestamptz;

create table public.avaliacoes (
  id uuid primary key default gen_random_uuid(),
  plantao_id uuid not null references public.plantoes(id) on delete restrict,
  avaliador_id uuid not null references public.usuarios(id) on delete restrict,
  avaliado_id uuid not null references public.usuarios(id) on delete restrict,
  tipo varchar(30) not null check (tipo in ('familia_para_profissional', 'profissional_para_familia')),
  nota numeric(2,1) not null check (nota between 0 and 5 and nota * 10 = trunc(nota * 10)),
  comentario_publico text check (comentario_publico is null or char_length(comentario_publico) <= 1000),
  comentario_privado text check (comentario_privado is null or char_length(comentario_privado) <= 2000),
  criado_em timestamptz not null default now(),
  constraint avaliacoes_pessoas_distintas check (avaliador_id <> avaliado_id),
  unique (plantao_id, avaliador_id, avaliado_id)
);

create index avaliacoes_avaliado_publicas_idx
on public.avaliacoes (avaliado_id, criado_em desc)
where tipo = 'familia_para_profissional' and comentario_publico is not null;

create index avaliacoes_avaliador_idx on public.avaliacoes (avaliador_id, criado_em desc);

alter table public.avaliacoes enable row level security;

revoke all on table public.avaliacoes from public, anon, authenticated;
grant all on table public.avaliacoes to service_role;

create or replace function public.criar_avaliacao(
  p_plantao_id uuid,
  p_nota numeric,
  p_comentario_publico text default null,
  p_comentario_privado text default null
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_usuario_id uuid := auth.uid();
  v_plantao public.plantoes%rowtype;
  v_avaliado_id uuid;
  v_tipo varchar(30);
  v_id uuid;
begin
  if v_usuario_id is null then
    raise exception 'autenticacao obrigatoria' using errcode = '42501';
  end if;
  if p_nota < 0 or p_nota > 5 or p_nota * 10 <> trunc(p_nota * 10) then
    raise exception 'nota invalida' using errcode = '22023';
  end if;

  select * into v_plantao from public.plantoes
  where id = p_plantao_id and deletado_em is null;
  if not found or v_plantao.status <> 'finalizado' or v_plantao.profissional_id is null then
    raise exception 'plantao indisponivel para avaliacao' using errcode = 'P0002';
  end if;
  if not exists (
    select 1 from public.pagamentos
    where plantao_id = p_plantao_id and status in ('RECEIVED', 'CONFIRMED')
  ) then
    raise exception 'pagamento nao confirmado' using errcode = '23514';
  end if;

  if v_usuario_id = v_plantao.familia_id then
    v_avaliado_id := v_plantao.profissional_id;
    v_tipo := 'familia_para_profissional';
  elsif v_usuario_id = v_plantao.profissional_id then
    v_avaliado_id := v_plantao.familia_id;
    v_tipo := 'profissional_para_familia';
  else
    raise exception 'usuario nao participa do plantao' using errcode = '42501';
  end if;

  insert into public.avaliacoes (
    plantao_id, avaliador_id, avaliado_id, tipo, nota, comentario_publico, comentario_privado
  ) values (
    p_plantao_id, v_usuario_id, v_avaliado_id, v_tipo, p_nota,
    nullif(btrim(p_comentario_publico), ''), nullif(btrim(p_comentario_privado), '')
  ) returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.listar_avaliacoes_publicas(
  p_profissional_id uuid,
  p_limite integer default 20
)
returns table (id uuid, nota numeric, comentario_publico text, criado_em timestamptz)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select a.id, a.nota, a.comentario_publico, a.criado_em
  from public.avaliacoes a
  where a.avaliado_id = p_profissional_id
    and a.tipo = 'familia_para_profissional'
    and a.comentario_publico is not null
  order by a.criado_em desc
  limit least(greatest(p_limite, 1), 50);
$$;

create or replace function public.obter_reputacao_profissional(p_profissional_id uuid)
returns table (
  profissional_id uuid, score numeric, selo varchar, media_notas numeric,
  total_avaliacoes integer, total_plantoes integer, taxa_conclusao numeric,
  tempo_medio_resposta_min integer, consistencia numeric, total_cancelamentos integer,
  atualizado_em timestamptz
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select p.usuario_id, p.score, p.selo_presenca, p.media_notas, p.total_avaliacoes,
    p.total_plantoes, p.taxa_conclusao, p.tempo_medio_resposta_min, p.consistencia,
    p.total_cancelamentos, p.score_atualizado_em
  from public.perfis_profissional p where p.usuario_id = p_profissional_id;
$$;

create or replace function public.listar_avaliacoes_recebidas()
returns table (
  id uuid, plantao_id uuid, tipo varchar, nota numeric, comentario_publico text,
  comentario_privado text, criado_em timestamptz
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select a.id, a.plantao_id, a.tipo, a.nota, a.comentario_publico,
    a.comentario_privado, a.criado_em
  from public.avaliacoes a
  where a.avaliado_id = auth.uid()
  order by a.criado_em desc
  limit 100;
$$;

revoke all on function public.criar_avaliacao(uuid, numeric, text, text) from public, anon;
revoke all on function public.listar_avaliacoes_publicas(uuid, integer) from public, anon;
revoke all on function public.obter_reputacao_profissional(uuid) from public, anon;
revoke all on function public.listar_avaliacoes_recebidas() from public, anon;
grant execute on function public.criar_avaliacao(uuid, numeric, text, text) to authenticated;
grant execute on function public.listar_avaliacoes_publicas(uuid, integer) to authenticated;
grant execute on function public.obter_reputacao_profissional(uuid) to authenticated;
grant execute on function public.listar_avaliacoes_recebidas() to authenticated;
