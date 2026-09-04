-- Modulo 04: busca full-text por experiencia clinica declarada no perfil publico.

create extension if not exists unaccent with schema extensions;

alter table public.perfis_profissional
  add column busca_experiencia tsvector not null default ''::tsvector;

create or replace function public.atualizar_busca_experiencia_profissional()
returns trigger
language plpgsql
set search_path = public, extensions, pg_temp
as $$
begin
  new.busca_experiencia := to_tsvector(
    'portuguese',
    extensions.unaccent(
      concat_ws(
        ' ',
        coalesce(new.especialidade, ''),
        coalesce(new.formacao, ''),
        coalesce(new.experiencia_profissional, ''),
        array_to_string(coalesce(new.casos_clinicos, '{}'), ' '),
        array_to_string(coalesce(new.cursos, '{}'), ' '),
        array_to_string(coalesce(new.especializacoes, '{}'), ' '),
        coalesce(new.bio, '')
      )
    )
  );
  return new;
end;
$$;

create trigger perfis_profissional_busca_experiencia
before insert or update of especialidade, formacao, experiencia_profissional,
  casos_clinicos, cursos, especializacoes, bio
on public.perfis_profissional
for each row execute function public.atualizar_busca_experiencia_profissional();

update public.perfis_profissional
set busca_experiencia = to_tsvector(
  'portuguese',
  extensions.unaccent(
    concat_ws(
      ' ',
      coalesce(especialidade, ''),
      coalesce(formacao, ''),
      coalesce(experiencia_profissional, ''),
      array_to_string(coalesce(casos_clinicos, '{}'), ' '),
      array_to_string(coalesce(cursos, '{}'), ' '),
      array_to_string(coalesce(especializacoes, '{}'), ' '),
      coalesce(bio, '')
    )
  )
);

create index perfis_profissional_busca_experiencia_idx
on public.perfis_profissional using gin (busca_experiencia);

drop function public.listar_profissionais_publicos();

create function public.listar_profissionais_publicos(p_experiencia text default null)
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
set search_path = public, extensions, pg_temp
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
    and u.deletado_em is null
    and (
      nullif(btrim(p_experiencia), '') is null
      or p.busca_experiencia @@ websearch_to_tsquery(
        'portuguese',
        extensions.unaccent(left(btrim(p_experiencia), 100))
      )
    );
end;
$$;

revoke all on function public.atualizar_busca_experiencia_profissional()
  from public, anon, authenticated;
revoke all on function public.listar_profissionais_publicos(text) from public, anon;
grant execute on function public.listar_profissionais_publicos(text) to authenticated;

