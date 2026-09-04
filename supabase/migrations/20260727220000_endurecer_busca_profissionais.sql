-- Expõe somente o recorte público necessário à busca, sem service_role nas rotas.

create or replace function public.usuario_pode_buscar_profissionais()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.usuarios u
    where u.id = auth.uid()
      and u.tipo = 'familia'
      and u.perfil_completo
      and u.deletado_em is null
  );
$$;

create or replace function public.listar_profissionais_publicos()
returns table (
  id uuid,
  usuario_id uuid,
  tipo varchar,
  categoria_atuacao varchar,
  profissao varchar,
  especialidade varchar,
  nome_completo varchar,
  cidade varchar,
  uf character(2),
  formacao text,
  experiencia_anos integer,
  experiencia_profissional text,
  locais_trabalho text[],
  casos_clinicos text[],
  cursos text[],
  especializacoes text[],
  bio text,
  modo_trabalho text,
  valor_hora numeric,
  valor_plantao numeric,
  raio_atuacao_km integer,
  disponibilidade jsonb,
  foto_url text,
  video_apresentacao_url text,
  score numeric,
  selo_presenca varchar,
  total_plantoes integer,
  latitude numeric,
  longitude numeric
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.usuario_pode_buscar_profissionais() then
    raise exception 'busca profissional nao autorizada' using errcode = '42501';
  end if;

  return query
  select
    p.id,
    p.usuario_id,
    u.tipo,
    p.categoria_atuacao,
    p.profissao,
    p.especialidade,
    p.nome_completo,
    p.cidade,
    p.uf,
    p.formacao,
    p.experiencia_anos,
    p.experiencia_profissional,
    p.locais_trabalho,
    p.casos_clinicos,
    p.cursos,
    p.especializacoes,
    p.bio,
    p.modo_trabalho,
    p.valor_hora,
    p.valor_plantao,
    p.raio_atuacao_km,
    p.disponibilidade,
    p.foto_url,
    p.video_apresentacao_url,
    p.score,
    p.selo_presenca,
    p.total_plantoes,
    p.latitude,
    p.longitude
  from public.perfis_profissional p
  join public.usuarios u on u.id = p.usuario_id
  where u.tipo in ('cuidador', 'tecnico', 'enfermeiro', 'assistente')
    and u.perfil_completo
    and u.deletado_em is null;
end;
$$;

create or replace function public.profissionais_com_conflito_busca(
  p_profissional_ids uuid[],
  p_inicio timestamptz,
  p_fim timestamptz
)
returns setof uuid
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.usuario_pode_buscar_profissionais()
    or p_inicio >= p_fim
    or coalesce(cardinality(p_profissional_ids), 0) > 1000 then
    raise exception 'consulta de agenda invalida' using errcode = '42501';
  end if;

  return query
  select distinct pl.profissional_id
  from public.plantoes pl
  where pl.profissional_id = any(p_profissional_ids)
    and pl.status in ('agendado', 'em_andamento')
    and pl.inicio < p_fim
    and pl.fim > p_inicio
    and pl.deletado_em is null;
end;
$$;

create or replace function public.midia_profissional_publica(p_bucket text, p_path text)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select public.usuario_pode_buscar_profissionais() and exists (
    select 1
    from public.perfis_profissional p
    join public.usuarios u on u.id = p.usuario_id
    where u.perfil_completo
      and u.deletado_em is null
      and (
        (p_bucket = 'fotos-perfil' and p.foto_url = p_path)
        or (p_bucket = 'videos-apresentacao' and p.video_apresentacao_url = p_path)
      )
  );
$$;

revoke all on function public.usuario_pode_buscar_profissionais() from public, anon;
revoke all on function public.listar_profissionais_publicos() from public, anon;
revoke all on function public.profissionais_com_conflito_busca(uuid[], timestamptz, timestamptz)
  from public, anon;
revoke all on function public.midia_profissional_publica(text, text) from public, anon;
grant execute on function public.usuario_pode_buscar_profissionais() to authenticated;
grant execute on function public.listar_profissionais_publicos() to authenticated;
grant execute on function public.profissionais_com_conflito_busca(uuid[], timestamptz, timestamptz)
  to authenticated;
grant execute on function public.midia_profissional_publica(text, text) to authenticated;

drop policy if exists midias_profissionais_publicas_select on storage.objects;
create policy midias_profissionais_publicas_select
on storage.objects for select to authenticated
using (public.midia_profissional_publica(bucket_id, name));
