-- Cadastro empresarial de profissionais entrevistados presencialmente.
-- Estes registros nao dependem de conta em auth.users e nao participam da busca publica.

create or replace function public.usuario_pode_gerir_admissoes()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.usuarios u
    left join public.perfis_gestor_escala g on g.usuario_id = u.id
    where u.id = auth.uid()
      and u.deletado_em is null
      and (
        u.tipo = 'admin'
        or (u.tipo = 'gestor_escala' and g.cargo = 'supervisora_enfermagem')
      )
  );
$$;

create table public.profissionais_empresa (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid unique references public.usuarios(id) on delete set null,
  cpf char(11) not null unique check (cpf ~ '^[0-9]{11}$'),
  nome_completo varchar(160) not null,
  data_nascimento date not null,
  celular varchar(13) not null,
  email varchar(200),
  categoria varchar(20) not null check (categoria in ('cuidador', 'tecnico', 'enfermeiro')),
  status varchar(30) not null default 'entrevistado' check (
    status in ('entrevistado', 'aprovado', 'em_espera', 'reprovado', 'ativo_escala', 'inativo')
  ),
  vinculo varchar(20) not null default 'a_definir' check (vinculo in ('mei', 'clt', 'a_definir')),
  curso_cuidador boolean,
  tecnico_enfermagem boolean,
  habilitacao boolean,
  turno_interesse varchar(10) check (turno_interesse in ('dia', 'noite', 'ambos', 'nao')),
  dados_cadastrais jsonb not null default '{}'::jsonb,
  foto_path text,
  validado_presencialmente_em timestamptz,
  validado_por uuid references public.usuarios(id),
  criado_por uuid not null references public.usuarios(id),
  atualizado_por uuid not null references public.usuarios(id),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

comment on table public.profissionais_empresa is
  'Profissionais internos cadastrados pela empresa, sem login obrigatorio e fora do marketplace.';
comment on column public.profissionais_empresa.usuario_id is
  'Vinculo futuro e opcional com a conta criada para o profissional, preservando o historico.';

create table public.entrevistas_admissao (
  id uuid primary key default gen_random_uuid(),
  profissional_empresa_id uuid references public.profissionais_empresa(id) on delete restrict,
  entrevistador_id uuid not null references public.usuarios(id),
  data_entrevista date not null default current_date,
  situacao varchar(20) not null default 'rascunho' check (situacao in ('rascunho', 'finalizada')),
  status_cadastro varchar(30) not null default 'entrevistado' check (
    status_cadastro in ('entrevistado', 'aprovado', 'em_espera', 'reprovado', 'ativo_escala', 'inativo')
  ),
  vinculo varchar(20) not null default 'a_definir' check (vinculo in ('mei', 'clt', 'a_definir')),
  etapa_atual smallint not null default 0 check (etapa_atual between 0 and 9),
  versao integer not null default 0 check (versao >= 0),
  dados_profissional_rascunho jsonb not null default '{}'::jsonb,
  respostas jsonb not null default '{}'::jsonb,
  observacoes_gerais text not null default '' check (length(observacoes_gerais) <= 4000),
  parecer_final varchar(20) check (parecer_final in ('aprovado', 'em_espera', 'reprovado')),
  disponibilidade_informada text not null default '' check (length(disponibilidade_informada) <= 4000),
  consentimento boolean not null default false,
  consentimento_em timestamptz,
  finalizado_em timestamptz,
  criado_por uuid not null references public.usuarios(id),
  atualizado_por uuid not null references public.usuarios(id),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create table public.entrevistas_admissao_sensiveis (
  entrevista_id uuid primary key references public.entrevistas_admissao(id) on delete cascade,
  dados jsonb not null default '{}'::jsonb,
  atualizado_por uuid not null references public.usuarios(id),
  atualizado_em timestamptz not null default now()
);

create table public.referencias_candidato (
  id uuid primary key default gen_random_uuid(),
  entrevista_id uuid not null references public.entrevistas_admissao(id) on delete cascade,
  nome varchar(160) not null,
  telefone varchar(13) not null,
  tempo_na_casa varchar(120) not null,
  ordem smallint not null default 0,
  criado_em timestamptz not null default now()
);

create table public.anexos_entrevista (
  id uuid primary key default gen_random_uuid(),
  entrevista_id uuid not null references public.entrevistas_admissao(id) on delete cascade,
  tipo varchar(40) not null check (
    tipo in ('foto_perfil', 'ficha_papel', 'certificado_curso', 'documento_foto', 'comprovante_endereco', 'cartao_cnpj')
  ),
  storage_path text not null unique,
  mime_type varchar(80) not null,
  tamanho_bytes bigint not null check (tamanho_bytes between 1 and 10485760),
  criado_por uuid not null references public.usuarios(id),
  criado_em timestamptz not null default now()
);

create table public.historico_entrevistas (
  id uuid primary key default gen_random_uuid(),
  entrevista_id uuid not null references public.entrevistas_admissao(id) on delete cascade,
  acao varchar(30) not null check (acao in ('criado', 'rascunho_salvo', 'finalizado', 'status_alterado')),
  estado_anterior jsonb,
  estado_novo jsonb not null,
  alterado_por uuid not null references public.usuarios(id),
  alterado_em timestamptz not null default now()
);

create index profissionais_empresa_filtros_idx
on public.profissionais_empresa (status, categoria, nome_completo);
create index entrevistas_admissao_profissional_idx
on public.entrevistas_admissao (profissional_empresa_id, criado_em desc);
create index referencias_candidato_entrevista_idx
on public.referencias_candidato (entrevista_id, ordem);
create index anexos_entrevista_entrevista_idx
on public.anexos_entrevista (entrevista_id, criado_em);
create index historico_entrevistas_entrevista_idx
on public.historico_entrevistas (entrevista_id, alterado_em desc);

create trigger profissionais_empresa_atualizar_timestamp
before update on public.profissionais_empresa
for each row execute function public.atualizar_timestamp();
create trigger entrevistas_admissao_atualizar_timestamp
before update on public.entrevistas_admissao
for each row execute function public.atualizar_timestamp();

create or replace function public.validar_cpf_profissional_empresa()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(new.cpf::text, 772026));
  if exists (
    select 1 from public.cpfs_usuarios c
    where c.cpf = new.cpf and (new.usuario_id is null or c.usuario_id <> new.usuario_id)
  ) then
    raise exception 'cpf_profissional_existente' using errcode = '23505';
  end if;
  return new;
end;
$$;

create trigger profissionais_empresa_validar_cpf
before insert or update of cpf, usuario_id on public.profissionais_empresa
for each row execute function public.validar_cpf_profissional_empresa();

alter table public.profissionais_empresa enable row level security;
alter table public.entrevistas_admissao enable row level security;
alter table public.entrevistas_admissao_sensiveis enable row level security;
alter table public.referencias_candidato enable row level security;
alter table public.anexos_entrevista enable row level security;
alter table public.historico_entrevistas enable row level security;

create policy profissionais_empresa_gestores_select on public.profissionais_empresa
for select to authenticated using (public.usuario_pode_gerir_admissoes());
create policy profissionais_empresa_gestores_insert on public.profissionais_empresa
for insert to authenticated with check (public.usuario_pode_gerir_admissoes());
create policy profissionais_empresa_gestores_update on public.profissionais_empresa
for update to authenticated using (public.usuario_pode_gerir_admissoes())
with check (public.usuario_pode_gerir_admissoes());

create policy entrevistas_admissao_gestores_select on public.entrevistas_admissao
for select to authenticated using (public.usuario_pode_gerir_admissoes());
create policy entrevistas_admissao_gestores_insert on public.entrevistas_admissao
for insert to authenticated with check (public.usuario_pode_gerir_admissoes());
create policy entrevistas_admissao_gestores_update on public.entrevistas_admissao
for update to authenticated using (public.usuario_pode_gerir_admissoes())
with check (public.usuario_pode_gerir_admissoes());

create policy entrevistas_sensiveis_gestores_select on public.entrevistas_admissao_sensiveis
for select to authenticated using (public.usuario_pode_gerir_admissoes());
create policy entrevistas_sensiveis_gestores_insert on public.entrevistas_admissao_sensiveis
for insert to authenticated with check (public.usuario_pode_gerir_admissoes());
create policy entrevistas_sensiveis_gestores_update on public.entrevistas_admissao_sensiveis
for update to authenticated using (public.usuario_pode_gerir_admissoes())
with check (public.usuario_pode_gerir_admissoes());

create policy referencias_candidato_gestores_all on public.referencias_candidato
for all to authenticated using (public.usuario_pode_gerir_admissoes())
with check (public.usuario_pode_gerir_admissoes());
create policy anexos_entrevista_gestores_all on public.anexos_entrevista
for all to authenticated using (public.usuario_pode_gerir_admissoes())
with check (public.usuario_pode_gerir_admissoes());
create policy historico_entrevistas_gestores_select on public.historico_entrevistas
for select to authenticated using (public.usuario_pode_gerir_admissoes());

revoke all on public.profissionais_empresa, public.entrevistas_admissao,
  public.entrevistas_admissao_sensiveis, public.referencias_candidato,
  public.anexos_entrevista, public.historico_entrevistas from public, anon;
grant select, insert, update on public.profissionais_empresa, public.entrevistas_admissao,
  public.entrevistas_admissao_sensiveis to authenticated;
grant select, insert, update, delete on public.referencias_candidato,
  public.anexos_entrevista to authenticated;
grant select on public.historico_entrevistas to authenticated;
grant all on public.profissionais_empresa, public.entrevistas_admissao,
  public.entrevistas_admissao_sensiveis, public.referencias_candidato,
  public.anexos_entrevista, public.historico_entrevistas to service_role;

create or replace function public.salvar_entrevista_admissao(
  p_entrevista_id uuid,
  p_payload jsonb,
  p_finalizar boolean default false
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_ator uuid := auth.uid();
  v_id uuid := p_entrevista_id;
  v_profissional_id uuid;
  v_profissional jsonb := coalesce(p_payload -> 'profissional', '{}'::jsonb);
  v_respostas jsonb := coalesce(p_payload -> 'respostas', '{}'::jsonb);
  v_cpf text := regexp_replace(coalesce(v_profissional ->> 'cpf', ''), '\D', '', 'g');
  v_nome text := trim(coalesce(v_profissional ->> 'nomeCompleto', ''));
  v_celular text := regexp_replace(coalesce(v_profissional ->> 'celular', ''), '\D', '', 'g');
  v_anterior jsonb;
  v_versao integer := coalesce((p_payload ->> 'versao')::integer, 0);
  v_referencia jsonb;
  v_status text := case
    when p_finalizar then coalesce(p_payload ->> 'parecerFinal', 'entrevistado')
    else coalesce(p_payload ->> 'statusCadastro', 'entrevistado')
  end;
begin
  if not public.usuario_pode_gerir_admissoes() then
    raise exception 'admissao_nao_autorizada' using errcode = '42501';
  end if;
  if p_finalizar and (
    length(v_nome) < 5 or v_cpf !~ '^[0-9]{11}$' or length(v_celular) < 10
    or coalesce(p_payload ->> 'parecerFinal', '') not in ('aprovado', 'em_espera', 'reprovado')
    or coalesce((p_payload ->> 'consentimento')::boolean, false) is not true
  ) then
    raise exception 'entrevista_incompleta' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.usuarios u
    left join public.perfis_gestor_escala g on g.usuario_id = u.id
    where u.id = (p_payload ->> 'entrevistadorId')::uuid
      and u.deletado_em is null
      and (u.tipo = 'admin' or (u.tipo = 'gestor_escala' and g.cargo = 'supervisora_enfermagem'))
  ) then
    raise exception 'entrevistador_invalido' using errcode = '22023';
  end if;

  if v_id is not null then
    select to_jsonb(e), e.profissional_empresa_id into v_anterior, v_profissional_id
    from public.entrevistas_admissao e where e.id = v_id for update;
    if not found then raise exception 'entrevista_nao_encontrada' using errcode = 'P0002'; end if;
    if (v_anterior ->> 'versao')::integer <> v_versao then
      raise exception 'entrevista_versao_desatualizada' using errcode = '40001';
    end if;
  end if;

  if v_cpf ~ '^[0-9]{11}$' and length(v_nome) >= 5
    and nullif(v_profissional ->> 'dataNascimento', '') is not null
    and length(v_celular) >= 10 then
    if v_profissional_id is null then
      select id into v_profissional_id from public.profissionais_empresa where cpf = v_cpf;
    end if;
    if v_profissional_id is null then
      insert into public.profissionais_empresa (
        cpf, nome_completo, data_nascimento, celular, email, categoria, status, vinculo,
        curso_cuidador, tecnico_enfermagem, habilitacao, turno_interesse,
        dados_cadastrais, validado_presencialmente_em, validado_por, criado_por, atualizado_por
      ) values (
        v_cpf, v_nome, nullif(v_profissional ->> 'dataNascimento', '')::date, v_celular,
        nullif(v_profissional ->> 'email', ''), coalesce(v_profissional ->> 'categoria', 'cuidador'),
        v_status,
        coalesce(p_payload ->> 'vinculo', 'a_definir'),
        (v_respostas ->> 'cursoCuidador')::boolean,
        (v_respostas ->> 'tecnicoEnfermagem')::boolean,
        (v_respostas ->> 'habilitacao')::boolean,
        nullif(v_respostas ->> 'turnoInteresse', ''), v_profissional,
        case when p_finalizar then now() else null end,
        case when p_finalizar then v_ator else null end, v_ator, v_ator
      ) returning id into v_profissional_id;
    else
      update public.profissionais_empresa set
        nome_completo = case when v_nome <> '' then v_nome else nome_completo end,
        data_nascimento = coalesce(nullif(v_profissional ->> 'dataNascimento', '')::date, data_nascimento),
        celular = case when v_celular <> '' then v_celular else celular end,
        email = nullif(v_profissional ->> 'email', ''),
        categoria = coalesce(v_profissional ->> 'categoria', categoria),
        status = v_status,
        vinculo = coalesce(p_payload ->> 'vinculo', vinculo),
        curso_cuidador = (v_respostas ->> 'cursoCuidador')::boolean,
        tecnico_enfermagem = (v_respostas ->> 'tecnicoEnfermagem')::boolean,
        habilitacao = (v_respostas ->> 'habilitacao')::boolean,
        turno_interesse = nullif(v_respostas ->> 'turnoInteresse', ''),
        dados_cadastrais = v_profissional,
        validado_presencialmente_em = case when p_finalizar then coalesce(validado_presencialmente_em, now()) else validado_presencialmente_em end,
        validado_por = case when p_finalizar then coalesce(validado_por, v_ator) else validado_por end,
        atualizado_por = v_ator
      where id = v_profissional_id;
    end if;
  end if;

  if v_id is null then
    insert into public.entrevistas_admissao (
      profissional_empresa_id, entrevistador_id, data_entrevista, situacao, status_cadastro,
      vinculo, etapa_atual, dados_profissional_rascunho, respostas, observacoes_gerais, parecer_final,
      disponibilidade_informada, consentimento, consentimento_em, finalizado_em,
      criado_por, atualizado_por
    ) values (
      v_profissional_id, (p_payload ->> 'entrevistadorId')::uuid,
      (p_payload ->> 'dataEntrevista')::date,
      case when p_finalizar then 'finalizada' else 'rascunho' end,
      v_status,
      coalesce(p_payload ->> 'vinculo', 'a_definir'),
      coalesce((p_payload ->> 'etapaAtual')::smallint, 0), v_profissional, v_respostas,
      coalesce(p_payload ->> 'observacoesGerais', ''), p_payload ->> 'parecerFinal',
      coalesce(p_payload ->> 'disponibilidadeInformada', ''),
      coalesce((p_payload ->> 'consentimento')::boolean, false),
      nullif(p_payload ->> 'consentimentoEm', '')::timestamptz,
      case when p_finalizar then now() else null end, v_ator, v_ator
    ) returning id into v_id;
  else
    update public.entrevistas_admissao set
      profissional_empresa_id = coalesce(v_profissional_id, profissional_empresa_id),
      entrevistador_id = (p_payload ->> 'entrevistadorId')::uuid,
      data_entrevista = (p_payload ->> 'dataEntrevista')::date,
      situacao = case when p_finalizar then 'finalizada' else situacao end,
      status_cadastro = v_status,
      vinculo = coalesce(p_payload ->> 'vinculo', vinculo),
      etapa_atual = coalesce((p_payload ->> 'etapaAtual')::smallint, etapa_atual),
      versao = versao + 1,
      dados_profissional_rascunho = v_profissional,
      respostas = v_respostas,
      observacoes_gerais = coalesce(p_payload ->> 'observacoesGerais', ''),
      parecer_final = nullif(p_payload ->> 'parecerFinal', ''),
      disponibilidade_informada = coalesce(p_payload ->> 'disponibilidadeInformada', ''),
      consentimento = coalesce((p_payload ->> 'consentimento')::boolean, false),
      consentimento_em = nullif(p_payload ->> 'consentimentoEm', '')::timestamptz,
      finalizado_em = case when p_finalizar then coalesce(finalizado_em, now()) else finalizado_em end,
      atualizado_por = v_ator
    where id = v_id;
  end if;

  insert into public.entrevistas_admissao_sensiveis (entrevista_id, dados, atualizado_por)
  values (v_id, coalesce(p_payload -> 'sensiveis', '{}'::jsonb), v_ator)
  on conflict (entrevista_id) do update set
    dados = excluded.dados, atualizado_por = excluded.atualizado_por, atualizado_em = now();

  delete from public.referencias_candidato where entrevista_id = v_id;
  for v_referencia in select value from jsonb_array_elements(coalesce(p_payload -> 'referencias', '[]'::jsonb))
  loop
    if length(trim(coalesce(v_referencia ->> 'nome', ''))) > 0
      or length(trim(coalesce(v_referencia ->> 'telefone', ''))) > 0 then
      insert into public.referencias_candidato (entrevista_id, nome, telefone, tempo_na_casa, ordem)
      values (
        v_id, coalesce(v_referencia ->> 'nome', ''),
        regexp_replace(coalesce(v_referencia ->> 'telefone', ''), '\D', '', 'g'),
        coalesce(v_referencia ->> 'tempoNaCasa', ''),
        (select count(*) from public.referencias_candidato where entrevista_id = v_id)
      );
    end if;
  end loop;

  insert into public.historico_entrevistas (
    entrevista_id, acao, estado_anterior, estado_novo, alterado_por
  ) values (
    v_id,
    case when p_entrevista_id is null then 'criado' when p_finalizar then 'finalizado' else 'rascunho_salvo' end,
    v_anterior,
    (select to_jsonb(e) from public.entrevistas_admissao e where e.id = v_id),
    v_ator
  );
  return v_id;
end;
$$;

revoke all on function public.salvar_entrevista_admissao(uuid, jsonb, boolean) from public;
grant execute on function public.salvar_entrevista_admissao(uuid, jsonb, boolean) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'entrevistas-admissao', 'entrevistas-admissao', false, 10485760,
  array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy entrevistas_admissao_storage_select on storage.objects
for select to authenticated using (
  bucket_id = 'entrevistas-admissao' and public.usuario_pode_gerir_admissoes()
);
create policy entrevistas_admissao_storage_insert on storage.objects
for insert to authenticated with check (
  bucket_id = 'entrevistas-admissao'
  and public.usuario_pode_gerir_admissoes()
  and (storage.foldername(name))[1] = auth.uid()::text
);
create policy entrevistas_admissao_storage_delete on storage.objects
for delete to authenticated using (
  bucket_id = 'entrevistas-admissao' and public.usuario_pode_gerir_admissoes()
);

create or replace function public.listar_entrevistadores_admissao()
returns table (id uuid, nome text, tipo text)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.usuario_pode_gerir_admissoes() then
    raise exception 'admissao_nao_autorizada' using errcode = '42501';
  end if;
  return query
  select u.id,
    coalesce(g.nome_completo, u.email)::text,
    u.tipo::text
  from public.usuarios u
  left join public.perfis_gestor_escala g on g.usuario_id = u.id
  where u.deletado_em is null
    and (u.tipo = 'admin' or (u.tipo = 'gestor_escala' and g.cargo = 'supervisora_enfermagem'))
  order by coalesce(g.nome_completo, u.email);
end;
$$;

create or replace function public.listar_profissionais_empresa_admissao(
  p_busca text default '',
  p_status text default null,
  p_categoria text default null,
  p_curso_cuidador boolean default null,
  p_tecnico_enfermagem boolean default null,
  p_habilitacao boolean default null,
  p_turno_interesse text default null
)
returns table (
  id uuid, nome_completo text, cpf text, celular text, categoria text, status text,
  vinculo text, curso_cuidador boolean, tecnico_enfermagem boolean, habilitacao boolean,
  turno_interesse text, possui_login boolean, entrevista_id uuid,
  entrevista_situacao text, entrevistador_nome text, data_entrevista date,
  foto_path text, atualizado_em timestamptz
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.usuario_pode_gerir_admissoes() then
    raise exception 'admissao_nao_autorizada' using errcode = '42501';
  end if;
  return query
  with entrevistas_recentes as (
    select ea.*,
      row_number() over (
        partition by coalesce(ea.profissional_empresa_id, ea.id)
        order by ea.criado_em desc
      ) as ordem_recente
    from public.entrevistas_admissao ea
  ), registros as (
    select coalesce(p.id, e.id) as id,
      coalesce(p.nome_completo, e.dados_profissional_rascunho ->> 'nomeCompleto', '') as nome,
      coalesce(p.cpf::text, regexp_replace(coalesce(e.dados_profissional_rascunho ->> 'cpf', ''), '\D', '', 'g')) as cpf,
      coalesce(p.celular, regexp_replace(coalesce(e.dados_profissional_rascunho ->> 'celular', ''), '\D', '', 'g')) as celular,
      coalesce(p.categoria, e.dados_profissional_rascunho ->> 'categoria', 'cuidador') as categoria,
      coalesce(p.status, e.status_cadastro) as status,
      coalesce(p.vinculo, e.vinculo) as vinculo,
      coalesce(p.curso_cuidador, (e.respostas ->> 'cursoCuidador')::boolean) as curso_cuidador,
      coalesce(p.tecnico_enfermagem, (e.respostas ->> 'tecnicoEnfermagem')::boolean) as tecnico_enfermagem,
      coalesce(p.habilitacao, (e.respostas ->> 'habilitacao')::boolean) as habilitacao,
      coalesce(p.turno_interesse, e.respostas ->> 'turnoInteresse') as turno_interesse,
      p.usuario_id is not null as possui_login,
      e.id as entrevista_id, e.situacao as entrevista_situacao,
      coalesce(g.nome_completo, u.email) as entrevistador_nome,
      e.data_entrevista,
      coalesce(p.foto_path, foto.storage_path) as foto_path,
      greatest(coalesce(p.atualizado_em, e.atualizado_em), e.atualizado_em) as atualizado_em
    from entrevistas_recentes e
    left join public.profissionais_empresa p on p.id = e.profissional_empresa_id
    join public.usuarios u on u.id = e.entrevistador_id
    left join public.perfis_gestor_escala g on g.usuario_id = u.id
    left join lateral (
      select a.storage_path from public.anexos_entrevista a
      where a.entrevista_id = e.id and a.tipo = 'foto_perfil'
      order by a.criado_em desc limit 1
    ) foto on true
    where e.ordem_recente = 1
  )
  select r.id, r.nome::text, r.cpf::text, r.celular::text, r.categoria::text,
    r.status::text, r.vinculo::text, r.curso_cuidador, r.tecnico_enfermagem,
    r.habilitacao, r.turno_interesse::text, r.possui_login,
    r.entrevista_id, r.entrevista_situacao::text, r.entrevistador_nome::text,
    r.data_entrevista, r.foto_path::text, r.atualizado_em
  from registros r
  where (trim(coalesce(p_busca, '')) = '' or extensions.unaccent(r.nome) ilike '%' || extensions.unaccent(trim(p_busca)) || '%'
    or r.cpf like '%' || regexp_replace(coalesce(p_busca, ''), '\D', '', 'g') || '%'
    or r.celular like '%' || regexp_replace(coalesce(p_busca, ''), '\D', '', 'g') || '%')
    and (p_status is null or r.status = p_status)
    and (p_categoria is null or r.categoria = p_categoria)
    and (p_curso_cuidador is null or r.curso_cuidador = p_curso_cuidador)
    and (p_tecnico_enfermagem is null or r.tecnico_enfermagem = p_tecnico_enfermagem)
    and (p_habilitacao is null or r.habilitacao = p_habilitacao)
    and (p_turno_interesse is null or r.turno_interesse = p_turno_interesse)
  order by r.nome;
end;
$$;

revoke all on function public.usuario_pode_gerir_admissoes() from public;
revoke all on function public.listar_entrevistadores_admissao() from public;
revoke all on function public.listar_profissionais_empresa_admissao(text, text, text, boolean, boolean, boolean, text) from public;
grant execute on function public.usuario_pode_gerir_admissoes() to authenticated;
grant execute on function public.listar_entrevistadores_admissao() to authenticated;
grant execute on function public.listar_profissionais_empresa_admissao(text, text, text, boolean, boolean, boolean, text) to authenticated;
