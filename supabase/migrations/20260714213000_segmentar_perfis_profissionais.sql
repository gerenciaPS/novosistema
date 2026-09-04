-- Separa profissionais de plantao da equipe assistente e amplia o historico profissional.

alter table public.perfis_profissional
  add column categoria_atuacao varchar(20),
  add column profissao varchar(40),
  add column outra_profissao varchar(100),
  add column categoria_registro varchar(50),
  add column situacao_registro varchar(20),
  add column validade_registro date,
  add column formacao text,
  add column experiencia_profissional text,
  add column locais_trabalho text[] not null default '{}',
  add column casos_clinicos text[] not null default '{}',
  add column referencias_profissionais jsonb not null default '[]'::jsonb,
  add column modo_trabalho text;

update public.perfis_profissional p
set
  categoria_atuacao = case when u.tipo = 'assistente' then 'assistente' else 'plantao' end,
  profissao = case u.tipo
    when 'cuidador' then 'cuidador'
    when 'tecnico' then 'tecnico_enfermagem'
    when 'enfermeiro' then 'enfermeiro'
    else 'outro'
  end
from public.usuarios u
where u.id = p.usuario_id;

alter table public.perfis_profissional
  alter column categoria_atuacao set not null,
  alter column profissao set not null,
  add constraint perfis_profissional_categoria_atuacao_check
    check (categoria_atuacao in ('plantao', 'assistente')),
  add constraint perfis_profissional_profissao_check
    check (profissao in (
      'cuidador', 'tecnico_enfermagem', 'enfermeiro', 'medico', 'fisioterapeuta',
      'terapeuta_ocupacional', 'psicologo', 'nutricionista', 'fonoaudiologo',
      'gerontologo', 'outro'
    )),
  add constraint perfis_profissional_situacao_registro_check
    check (
      situacao_registro is null
      or situacao_registro in ('ativo', 'provisorio', 'vencido', 'suspenso', 'outro')
    );

alter table public.documentos_profissional
  drop constraint if exists documentos_profissional_tipo_check;

alter table public.documentos_profissional
  add constraint documentos_profissional_tipo_check check (
    tipo in (
      'identificacao_frente', 'identificacao_verso', 'comprovante_endereco',
      'registro_profissional', 'comprovante_formacao', 'certificados_cursos'
    )
  );

create or replace function public.salvar_perfil_profissional_v2(
  p_usuario_id uuid,
  p_tipo varchar,
  p_categoria_atuacao varchar,
  p_profissao varchar,
  p_outra_profissao varchar,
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
  p_categoria_registro varchar,
  p_situacao_registro varchar,
  p_validade_registro date,
  p_especialidade varchar,
  p_formacao text,
  p_experiencia_anos integer,
  p_experiencia_profissional text,
  p_locais_trabalho text[],
  p_casos_clinicos text[],
  p_cursos text[],
  p_especializacoes text[],
  p_referencias_profissionais jsonb,
  p_bio text,
  p_modo_trabalho text,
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

  if (
    p_tipo in ('cuidador', 'tecnico', 'enfermeiro')
    and (
      p_categoria_atuacao <> 'plantao'
      or p_profissao <> case p_tipo
        when 'cuidador' then 'cuidador'
        when 'tecnico' then 'tecnico_enfermagem'
        else 'enfermeiro'
      end
    )
  ) or (p_tipo = 'assistente' and p_categoria_atuacao <> 'assistente') then
    raise exception 'categoria profissional invalida' using errcode = '22023';
  end if;

  if p_tipo in ('tecnico', 'enfermeiro') and p_conselho <> 'COREN' then
    raise exception 'registro COREN obrigatorio' using errcode = '22023';
  end if;

  insert into public.cpfs_usuarios (usuario_id, cpf)
  values (p_usuario_id, p_cpf)
  on conflict (usuario_id) do update set cpf = excluded.cpf;

  insert into public.perfis_profissional (
    usuario_id, categoria_atuacao, profissao, outra_profissao, cpf, nome_completo, rg,
    data_nascimento, telefone, cep, logradouro, numero, complemento, bairro, cidade, uf,
    registro_profissional, conselho, uf_conselho, categoria_registro, situacao_registro,
    validade_registro, especialidade, formacao, experiencia_anos, experiencia_profissional,
    locais_trabalho, casos_clinicos, cursos, especializacoes, referencias_profissionais,
    bio, modo_trabalho, valor_hora, valor_plantao, raio_atuacao_km, disponibilidade
  ) values (
    p_usuario_id, p_categoria_atuacao, p_profissao, nullif(p_outra_profissao, ''), p_cpf,
    p_nome_completo, p_rg, p_data_nascimento, p_telefone, p_cep, p_logradouro, p_numero,
    nullif(p_complemento, ''), p_bairro, p_cidade, p_uf, nullif(p_registro_profissional, ''),
    nullif(p_conselho, 'SEM_CONSELHO'), nullif(p_uf_conselho, ''),
    nullif(p_categoria_registro, ''), nullif(p_situacao_registro, ''), p_validade_registro,
    nullif(p_especialidade, ''), p_formacao, p_experiencia_anos, p_experiencia_profissional,
    coalesce(p_locais_trabalho, '{}'), coalesce(p_casos_clinicos, '{}'), coalesce(p_cursos, '{}'),
    coalesce(p_especializacoes, '{}'), coalesce(p_referencias_profissionais, '[]'::jsonb),
    p_bio, p_modo_trabalho, p_valor_hora, p_valor_plantao, p_raio_atuacao_km,
    coalesce(p_disponibilidade, '[]'::jsonb)
  )
  on conflict (usuario_id) do update set
    categoria_atuacao = excluded.categoria_atuacao,
    profissao = excluded.profissao,
    outra_profissao = excluded.outra_profissao,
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
    categoria_registro = excluded.categoria_registro,
    situacao_registro = excluded.situacao_registro,
    validade_registro = excluded.validade_registro,
    especialidade = excluded.especialidade,
    formacao = excluded.formacao,
    experiencia_anos = excluded.experiencia_anos,
    experiencia_profissional = excluded.experiencia_profissional,
    locais_trabalho = excluded.locais_trabalho,
    casos_clinicos = excluded.casos_clinicos,
    cursos = excluded.cursos,
    especializacoes = excluded.especializacoes,
    referencias_profissionais = excluded.referencias_profissionais,
    bio = excluded.bio,
    modo_trabalho = excluded.modo_trabalho,
    valor_hora = excluded.valor_hora,
    valor_plantao = excluded.valor_plantao,
    raio_atuacao_km = excluded.raio_atuacao_km,
    disponibilidade = excluded.disponibilidade;

  update public.usuarios set perfil_completo = false where id = p_usuario_id;
end;
$$;

revoke all on function public.salvar_perfil_profissional_v2(
  uuid, varchar, varchar, varchar, varchar, char, varchar, varchar, date, varchar, char,
  varchar, varchar, varchar, varchar, varchar, char, varchar, varchar, char, varchar,
  varchar, date, varchar, text, integer, text, text[], text[], text[], text[], jsonb, text,
  text, numeric, numeric, integer, jsonb
) from public, anon, authenticated;
grant execute on function public.salvar_perfil_profissional_v2(
  uuid, varchar, varchar, varchar, varchar, char, varchar, varchar, date, varchar, char,
  varchar, varchar, varchar, varchar, varchar, char, varchar, varchar, char, varchar,
  varchar, date, varchar, text, integer, text, text[], text[], text[], text[], jsonb, text,
  text, numeric, numeric, integer, jsonb
) to service_role;

create or replace function public.confirmar_midia_profissional(
  p_usuario_id uuid,
  p_tipo varchar,
  p_path text,
  p_mime_type varchar,
  p_tamanho_bytes bigint,
  p_tipo_documento varchar default null,
  p_duracao_segundos integer default null
)
returns void
language plpgsql
security definer
set search_path = public, storage, pg_temp
as $$
declare
  v_tipo_usuario varchar;
  v_conselho varchar;
  v_bucket varchar;
  v_documentos_ok boolean;
begin
  select u.tipo, p.conselho into v_tipo_usuario, v_conselho
  from public.usuarios u
  join public.perfis_profissional p on p.usuario_id = u.id
  where u.id = p_usuario_id and u.deletado_em is null;

  if v_tipo_usuario is null or v_tipo_usuario not in ('cuidador', 'tecnico', 'enfermeiro', 'assistente') then
    raise exception 'perfil profissional nao encontrado' using errcode = '42501';
  end if;

  if p_path not like p_usuario_id::text || '/%' then
    raise exception 'caminho de upload invalido' using errcode = '42501';
  end if;

  v_bucket := case p_tipo
    when 'foto_ao_vivo' then 'fotos-perfil'
    when 'video_apresentacao' then 'videos-apresentacao'
    when 'documento' then 'documentos-profissional'
    else null
  end;

  if v_bucket is null or not exists (
    select 1 from storage.objects where bucket_id = v_bucket and name = p_path
  ) then
    raise exception 'arquivo de upload nao encontrado' using errcode = 'P0002';
  end if;

  if p_tipo = 'foto_ao_vivo' then
    update public.perfis_profissional set foto_url = p_path where usuario_id = p_usuario_id;
  elsif p_tipo = 'video_apresentacao' then
    if p_duracao_segundos is null or p_duracao_segundos not between 60 and 180 then
      raise exception 'duracao de video invalida' using errcode = '22023';
    end if;
    update public.perfis_profissional set
      video_apresentacao_url = p_path,
      video_apresentacao_duracao_segundos = p_duracao_segundos
    where usuario_id = p_usuario_id;
  elsif p_tipo = 'documento' then
    if p_tipo_documento not in (
      'identificacao_frente', 'identificacao_verso', 'comprovante_endereco',
      'registro_profissional', 'comprovante_formacao', 'certificados_cursos'
    ) then
      raise exception 'tipo de documento invalido' using errcode = '22023';
    end if;
    insert into public.documentos_profissional (
      usuario_id, tipo, storage_path, mime_type, tamanho_bytes
    ) values (
      p_usuario_id, p_tipo_documento, p_path, p_mime_type, p_tamanho_bytes
    )
    on conflict (usuario_id, tipo) do update set
      storage_path = excluded.storage_path,
      mime_type = excluded.mime_type,
      tamanho_bytes = excluded.tamanho_bytes,
      status = 'auto_aprovado';
  end if;

  select
    count(*) filter (where tipo in (
      'identificacao_frente', 'identificacao_verso', 'comprovante_endereco'
    ) and status = 'auto_aprovado') = 3
    and (
      v_conselho is null
      or count(*) filter (where tipo = 'registro_profissional' and status = 'auto_aprovado') = 1
    )
  into v_documentos_ok
  from public.documentos_profissional
  where usuario_id = p_usuario_id;

  update public.usuarios u set perfil_completo = (
    v_documentos_ok and exists (
      select 1 from public.perfis_profissional p
      where p.usuario_id = p_usuario_id
        and p.foto_url is not null
        and p.video_apresentacao_url is not null
        and p.video_apresentacao_duracao_segundos between 60 and 180
    )
  ) where u.id = p_usuario_id;
end;
$$;

revoke all on function public.confirmar_midia_profissional(
  uuid, varchar, text, varchar, bigint, varchar, integer
) from public, anon, authenticated;
grant execute on function public.confirmar_midia_profissional(
  uuid, varchar, text, varchar, bigint, varchar, integer
) to service_role;
