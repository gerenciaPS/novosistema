-- Modulo 02: salvamento progressivo dos dados profissionais.

create or replace function public.salvar_perfil_profissional_dados(
  p_usuario_id uuid,
  p_tipo varchar,
  p_cpf char(11),
  p_nome_completo varchar,
  p_rg varchar,
  p_data_nascimento date,
  p_telefone varchar,
  p_cep char(8),
  p_logradouro varchar,
  p_numero varchar,
  p_complemento varchar,
  p_bairro varchar,
  p_cidade varchar,
  p_uf char(2),
  p_registro_profissional varchar,
  p_conselho varchar,
  p_uf_conselho char(2),
  p_especialidade varchar,
  p_experiencia_anos integer,
  p_cursos text[],
  p_especializacoes text[],
  p_bio text,
  p_valor_hora numeric,
  p_valor_plantao numeric,
  p_raio_atuacao_km integer,
  p_disponibilidade jsonb
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if p_tipo not in ('cuidador', 'tecnico', 'enfermeiro', 'assistente') or not exists (
    select 1
    from public.usuarios
    where id = p_usuario_id and tipo = p_tipo and deletado_em is null
  ) then
    raise exception 'tipo profissional nao corresponde ao usuario' using errcode = '42501';
  end if;

  insert into public.cpfs_usuarios (usuario_id, cpf)
  values (p_usuario_id, p_cpf)
  on conflict (usuario_id) do update set cpf = excluded.cpf;

  insert into public.perfis_profissional (
    usuario_id, cpf, nome_completo, rg, data_nascimento, telefone, cep, logradouro, numero,
    complemento, bairro, cidade, uf, registro_profissional, conselho, uf_conselho, especialidade,
    experiencia_anos, cursos, especializacoes, bio, valor_hora, valor_plantao, raio_atuacao_km,
    disponibilidade
  ) values (
    p_usuario_id, p_cpf, p_nome_completo, p_rg, p_data_nascimento, p_telefone, p_cep,
    p_logradouro, p_numero, nullif(p_complemento, ''), p_bairro, p_cidade, p_uf,
    nullif(p_registro_profissional, ''), nullif(p_conselho, ''), p_uf_conselho,
    nullif(p_especialidade, ''), p_experiencia_anos, coalesce(p_cursos, '{}'),
    coalesce(p_especializacoes, '{}'), p_bio, p_valor_hora, p_valor_plantao,
    p_raio_atuacao_km, p_disponibilidade
  )
  on conflict (usuario_id) do update set
    cpf = excluded.cpf,
    nome_completo = excluded.nome_completo,
    rg = excluded.rg,
    data_nascimento = excluded.data_nascimento,
    telefone = excluded.telefone,
    cep = excluded.cep,
    logradouro = excluded.logradouro,
    numero = excluded.numero,
    complemento = excluded.complemento,
    bairro = excluded.bairro,
    cidade = excluded.cidade,
    uf = excluded.uf,
    registro_profissional = excluded.registro_profissional,
    conselho = excluded.conselho,
    uf_conselho = excluded.uf_conselho,
    especialidade = excluded.especialidade,
    experiencia_anos = excluded.experiencia_anos,
    cursos = excluded.cursos,
    especializacoes = excluded.especializacoes,
    bio = excluded.bio,
    valor_hora = excluded.valor_hora,
    valor_plantao = excluded.valor_plantao,
    raio_atuacao_km = excluded.raio_atuacao_km,
    disponibilidade = excluded.disponibilidade;

  update public.usuarios set perfil_completo = false where id = p_usuario_id;
end;
$$;

revoke all on function public.salvar_perfil_profissional_dados(
  uuid, varchar, char, varchar, varchar, date, varchar, char, varchar, varchar, varchar, varchar,
  varchar, char, varchar, varchar, char, varchar, integer, text[], text[], text, numeric, numeric,
  integer, jsonb
) from public, anon, authenticated;
grant execute on function public.salvar_perfil_profissional_dados(
  uuid, varchar, char, varchar, varchar, date, varchar, char, varchar, varchar, varchar, varchar,
  varchar, char, varchar, varchar, char, varchar, integer, text[], text[], text, numeric, numeric,
  integer, jsonb
) to service_role;
