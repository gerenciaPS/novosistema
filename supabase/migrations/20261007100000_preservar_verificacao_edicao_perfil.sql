-- Preserva a verificacao documental em edicoes operacionais do perfil profissional.
-- Alteracoes em dados comprovados invalidam somente os documentos relacionados.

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
  v_perfil_anterior jsonb;
  v_documentos_ok boolean;
begin
  if v_usuario_id is null then
    raise exception 'usuario nao autenticado' using errcode = '42501';
  end if;

  select to_jsonb(p) into v_perfil_anterior
  from public.perfis_profissional p
  where p.usuario_id = v_usuario_id;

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

  if v_perfil_anterior is not null then
    if trim(coalesce(v_perfil_anterior ->> 'cpf', ''))
         is distinct from trim(coalesce(p_cpf::text, ''))
      or coalesce(v_perfil_anterior ->> 'nome_completo', '')
         is distinct from coalesce(p_nome_completo, '')
      or coalesce(v_perfil_anterior ->> 'rg', '')
         is distinct from coalesce(p_rg, '')
      or coalesce(v_perfil_anterior ->> 'data_nascimento', '')
         is distinct from coalesce(p_data_nascimento::text, '') then
      update public.documentos_profissional set
        status = 'em_analise',
        motivo_rejeicao = null,
        revisado_por = null,
        revisado_em = null
      where usuario_id = v_usuario_id
        and tipo in ('identificacao_frente', 'identificacao_verso')
        and status = 'aprovado';
    end if;

    if trim(coalesce(v_perfil_anterior ->> 'cep', ''))
         is distinct from trim(coalesce(p_cep::text, ''))
      or coalesce(v_perfil_anterior ->> 'logradouro', '')
         is distinct from coalesce(p_logradouro, '')
      or coalesce(v_perfil_anterior ->> 'numero', '')
         is distinct from coalesce(p_numero, '')
      or coalesce(v_perfil_anterior ->> 'complemento', '')
         is distinct from coalesce(p_complemento, '')
      or coalesce(v_perfil_anterior ->> 'bairro', '')
         is distinct from coalesce(p_bairro, '')
      or coalesce(v_perfil_anterior ->> 'cidade', '')
         is distinct from coalesce(p_cidade, '')
      or trim(coalesce(v_perfil_anterior ->> 'uf', ''))
         is distinct from trim(coalesce(p_uf::text, '')) then
      update public.documentos_profissional set
        status = 'em_analise',
        motivo_rejeicao = null,
        revisado_por = null,
        revisado_em = null
      where usuario_id = v_usuario_id
        and tipo = 'comprovante_endereco'
        and status = 'aprovado';
    end if;

    if coalesce(v_perfil_anterior ->> 'registro_profissional', '')
         is distinct from coalesce(p_registro_profissional, '')
      or coalesce(v_perfil_anterior ->> 'conselho', 'SEM_CONSELHO')
         is distinct from coalesce(nullif(p_conselho, ''), 'SEM_CONSELHO')
      or trim(coalesce(v_perfil_anterior ->> 'uf_conselho', ''))
         is distinct from trim(coalesce(p_uf_conselho::text, ''))
      or coalesce(v_perfil_anterior ->> 'categoria_registro', '')
         is distinct from coalesce(p_categoria_registro, '')
      or coalesce(v_perfil_anterior ->> 'situacao_registro', '')
         is distinct from coalesce(p_situacao_registro, '')
      or coalesce(v_perfil_anterior ->> 'validade_registro', '')
         is distinct from coalesce(p_validade_registro::text, '') then
      update public.documentos_profissional set
        status = 'em_analise',
        motivo_rejeicao = null,
        revisado_por = null,
        revisado_em = null
      where usuario_id = v_usuario_id
        and tipo = 'registro_profissional'
        and status = 'aprovado';
    end if;
  end if;

  select
    count(*) filter (
      where tipo in ('identificacao_frente', 'identificacao_verso', 'comprovante_endereco')
        and status = 'aprovado'
    ) = 3
    and (
      p_conselho is null or p_conselho in ('', 'SEM_CONSELHO')
      or count(*) filter (where tipo = 'registro_profissional' and status = 'aprovado') = 1
    )
  into v_documentos_ok
  from public.documentos_profissional
  where usuario_id = v_usuario_id;

  update public.usuarios u set perfil_completo = (
    v_documentos_ok and exists (
      select 1 from public.perfis_profissional p
      where p.usuario_id = v_usuario_id
        and p.foto_url is not null
        and p.video_apresentacao_url is not null
        and p.video_apresentacao_duracao_segundos between 60 and 180
    )
  ) where u.id = v_usuario_id;
end;
$$;

revoke all on function public.salvar_meu_perfil_profissional_v2(
  varchar, varchar, varchar, varchar, char, varchar, varchar, date, varchar, char, varchar,
  varchar, varchar, varchar, varchar, char, varchar, varchar, char, varchar, varchar, date,
  varchar, text, integer, text, text[], text[], text[], text[], jsonb, text, text, numeric,
  numeric, integer, jsonb
) from public, anon;

grant execute on function public.salvar_meu_perfil_profissional_v2(
  varchar, varchar, varchar, varchar, char, varchar, varchar, date, varchar, char, varchar,
  varchar, varchar, varchar, varchar, char, varchar, varchar, char, varchar, varchar, date,
  varchar, text, integer, text, text[], text[], text[], text[], jsonb, text, text, numeric,
  numeric, integer, jsonb
) to authenticated;

comment on function public.salvar_meu_perfil_profissional_v2(
  varchar, varchar, varchar, varchar, char, varchar, varchar, date, varchar, char, varchar,
  varchar, varchar, varchar, varchar, char, varchar, varchar, char, varchar, varchar, date,
  varchar, text, integer, text, text[], text[], text[], text[], jsonb, text, text, numeric,
  numeric, integer, jsonb
) is 'Salva o perfil autenticado, preservando verificacao em edicoes comuns e invalidando somente documentos afetados por mudancas sensiveis.';
