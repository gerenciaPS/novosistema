-- Modulo 02: onboarding autenticado sem expor operacoes administrativas ao cliente.

grant select on public.perfis_familia, public.perfis_profissional,
  public.documentos_profissional to authenticated;

drop policy if exists perfil_familia_proprio_select on public.perfis_familia;
create policy perfil_familia_proprio_select
on public.perfis_familia for select to authenticated
using (usuario_id = auth.uid());

drop policy if exists perfil_profissional_proprio_select on public.perfis_profissional;
create policy perfil_profissional_proprio_select
on public.perfis_profissional for select to authenticated
using (usuario_id = auth.uid());

drop policy if exists documentos_profissional_proprios_select on public.documentos_profissional;
create policy documentos_profissional_proprios_select
on public.documentos_profissional for select to authenticated
using (usuario_id = auth.uid());

create or replace function public.salvar_meu_perfil_familia(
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
  p_nome_pai varchar,
  p_nome_mae varchar,
  p_contato_1_nome varchar,
  p_contato_1_telefone varchar,
  p_contato_2_nome varchar,
  p_contato_2_telefone varchar,
  p_como_ficou_sabendo varchar
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_usuario_id uuid := auth.uid();
begin
  if v_usuario_id is null then
    raise exception 'usuario nao autenticado' using errcode = '42501';
  end if;

  perform public.salvar_perfil_familia(
    v_usuario_id, p_cpf, p_nome_completo, p_rg, p_data_nascimento, p_telefone, p_cep,
    p_logradouro, p_numero, p_complemento, p_bairro, p_cidade, p_uf, p_nome_pai,
    p_nome_mae, p_contato_1_nome, p_contato_1_telefone, p_contato_2_nome,
    p_contato_2_telefone, p_como_ficou_sabendo
  );
end;
$$;

create or replace function public.salvar_meu_perfil_profissional_v2(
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
declare
  v_usuario_id uuid := auth.uid();
begin
  if v_usuario_id is null then
    raise exception 'usuario nao autenticado' using errcode = '42501';
  end if;

  perform public.salvar_perfil_profissional_v2(
    v_usuario_id, p_tipo, p_categoria_atuacao, p_profissao, p_outra_profissao, p_cpf,
    p_nome_completo, p_rg, p_data_nascimento, p_telefone, p_cep, p_logradouro, p_numero,
    p_complemento, p_bairro, p_cidade, p_uf, p_registro_profissional, p_conselho,
    p_uf_conselho, p_categoria_registro, p_situacao_registro, p_validade_registro,
    p_especialidade, p_formacao, p_experiencia_anos, p_experiencia_profissional,
    p_locais_trabalho, p_casos_clinicos, p_cursos, p_especializacoes,
    p_referencias_profissionais, p_bio, p_modo_trabalho, p_valor_hora, p_valor_plantao,
    p_raio_atuacao_km, p_disponibilidade
  );
end;
$$;

create or replace function public.confirmar_minha_midia_profissional(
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
  v_usuario_id uuid := auth.uid();
begin
  if v_usuario_id is null or p_path not like v_usuario_id::text || '/%' then
    raise exception 'arquivo nao pertence ao usuario autenticado' using errcode = '42501';
  end if;

  perform public.confirmar_midia_profissional(
    v_usuario_id, p_tipo, p_path, p_mime_type, p_tamanho_bytes,
    p_tipo_documento, p_duracao_segundos
  );
end;
$$;

create or replace function public.atualizar_minhas_coordenadas_profissionais(
  p_latitude double precision,
  p_longitude double precision
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null
    or p_latitude not between -90 and 90
    or p_longitude not between -180 and 180 then
    raise exception 'coordenadas invalidas' using errcode = '22023';
  end if;

  update public.perfis_profissional
  set latitude = p_latitude, longitude = p_longitude
  where usuario_id = auth.uid();

  if not found then
    raise exception 'perfil profissional nao encontrado' using errcode = 'P0002';
  end if;
end;
$$;

revoke all on function public.salvar_meu_perfil_familia(
  char, varchar, varchar, date, varchar, char, varchar, varchar, varchar, varchar, varchar,
  char, varchar, varchar, varchar, varchar, varchar, varchar, varchar
) from public, anon;
revoke all on function public.salvar_meu_perfil_profissional_v2(
  varchar, varchar, varchar, varchar, char, varchar, varchar, date, varchar, char, varchar,
  varchar, varchar, varchar, varchar, char, varchar, varchar, char, varchar, varchar, date,
  varchar, text, integer, text, text[], text[], text[], text[], jsonb, text, text, numeric,
  numeric, integer, jsonb
) from public, anon;
revoke all on function public.confirmar_minha_midia_profissional(
  varchar, text, varchar, bigint, varchar, integer
) from public, anon;
revoke all on function public.atualizar_minhas_coordenadas_profissionais(
  double precision, double precision
) from public, anon;

grant execute on function public.salvar_meu_perfil_familia(
  char, varchar, varchar, date, varchar, char, varchar, varchar, varchar, varchar, varchar,
  char, varchar, varchar, varchar, varchar, varchar, varchar, varchar
) to authenticated;
grant execute on function public.salvar_meu_perfil_profissional_v2(
  varchar, varchar, varchar, varchar, char, varchar, varchar, date, varchar, char, varchar,
  varchar, varchar, varchar, varchar, char, varchar, varchar, char, varchar, varchar, date,
  varchar, text, integer, text, text[], text[], text[], text[], jsonb, text, text, numeric,
  numeric, integer, jsonb
) to authenticated;
grant execute on function public.confirmar_minha_midia_profissional(
  varchar, text, varchar, bigint, varchar, integer
) to authenticated;
grant execute on function public.atualizar_minhas_coordenadas_profissionais(
  double precision, double precision
) to authenticated;

drop policy if exists midias_profissionais_proprias_select on storage.objects;
create policy midias_profissionais_proprias_select
on storage.objects for select to authenticated
using (
  bucket_id in ('fotos-perfil', 'videos-apresentacao', 'documentos-profissional')
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists midias_profissionais_proprias_insert on storage.objects;
create policy midias_profissionais_proprias_insert
on storage.objects for insert to authenticated
with check (
  bucket_id in ('fotos-perfil', 'videos-apresentacao', 'documentos-profissional')
  and (storage.foldername(name))[1] = auth.uid()::text
);
