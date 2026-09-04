-- Modulo 07: anexos clinicos privados vinculados ao prontuario.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'documentos-paciente', 'documentos-paciente', false, 5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create table public.anexos_prontuario (
  id uuid primary key default gen_random_uuid(),
  prontuario_id uuid not null references public.prontuarios_minimos(id) on delete cascade,
  categoria varchar(30) not null check (
    categoria in ('foto_clinica', 'grafico_sinais', 'documento')
  ),
  nome_original varchar(200) not null,
  mime_type varchar(50) not null check (
    mime_type in ('image/jpeg', 'image/png', 'image/webp', 'application/pdf')
  ),
  tamanho_bytes bigint not null check (tamanho_bytes > 0 and tamanho_bytes <= 5242880),
  descricao varchar(500),
  path text not null unique,
  criado_por uuid not null references public.usuarios(id),
  criado_em timestamptz not null default now()
);

create index anexos_prontuario_prontuario_idx
on public.anexos_prontuario (prontuario_id, criado_em desc);

alter table public.anexos_prontuario enable row level security;

create policy anexos_prontuario_participantes_select
on public.anexos_prontuario for select to authenticated
using (exists (
  select 1
  from public.prontuarios_minimos pr
  join public.plantoes pl on pl.id = pr.plantao_id
  where pr.id = anexos_prontuario.prontuario_id
    and (pl.familia_id = auth.uid() or pr.profissional_id = auth.uid())
));

revoke all on public.anexos_prontuario from public, anon, authenticated;
grant select on public.anexos_prontuario to authenticated;
grant all on public.anexos_prontuario to service_role;

create or replace function public.usuario_pode_ler_anexo_prontuario(p_path text)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.anexos_prontuario a
    join public.prontuarios_minimos pr on pr.id = a.prontuario_id
    join public.plantoes pl on pl.id = pr.plantao_id
    where a.path = p_path
      and (pl.familia_id = auth.uid() or pr.profissional_id = auth.uid())
  );
$$;

drop policy if exists anexos_prontuario_participantes_select on storage.objects;
create policy anexos_prontuario_participantes_select
on storage.objects for select to authenticated
using (
  bucket_id = 'documentos-paciente'
  and (
    (storage.foldername(name))[1] = auth.uid()::text
    or public.usuario_pode_ler_anexo_prontuario(name)
  )
);

drop policy if exists anexos_prontuario_profissional_insert on storage.objects;
create policy anexos_prontuario_profissional_insert
on storage.objects for insert to authenticated
with check (
  bucket_id = 'documentos-paciente'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists anexos_prontuario_profissional_delete on storage.objects;
create policy anexos_prontuario_profissional_delete
on storage.objects for delete to authenticated
using (
  bucket_id = 'documentos-paciente'
  and (storage.foldername(name))[1] = auth.uid()::text
);

create or replace function public.confirmar_meu_anexo_prontuario(
  p_prontuario_id uuid,
  p_path text,
  p_categoria varchar,
  p_nome_original varchar,
  p_mime_type varchar,
  p_tamanho_bytes bigint,
  p_descricao varchar
)
returns uuid
language plpgsql
security definer
set search_path = public, storage, pg_temp
as $$
declare
  v_usuario_id uuid := auth.uid();
  v_profissional_id uuid;
  v_prontuario_status varchar;
  v_plantao_status varchar;
  v_mime_real text;
  v_tamanho_real bigint;
  v_id uuid;
begin
  if v_usuario_id is null then
    raise exception 'autenticacao obrigatoria' using errcode = '42501';
  end if;

  select pr.profissional_id, pr.status, pl.status
  into v_profissional_id, v_prontuario_status, v_plantao_status
  from public.prontuarios_minimos pr
  join public.plantoes pl on pl.id = pr.plantao_id
  where pr.id = p_prontuario_id
  for update of pr;

  if not found then
    raise exception 'prontuario nao encontrado' using errcode = 'P0002';
  end if;
  if v_profissional_id <> v_usuario_id
    or v_prontuario_status <> 'rascunho'
    or v_plantao_status <> 'em_andamento' then
    raise exception 'anexo nao autorizado' using errcode = '42501';
  end if;
  if p_path not like v_usuario_id::text || '/' || p_prontuario_id::text || '/%'
    or p_categoria not in ('foto_clinica', 'grafico_sinais', 'documento')
    or p_mime_type not in ('image/jpeg', 'image/png', 'image/webp', 'application/pdf')
    or p_tamanho_bytes <= 0 or p_tamanho_bytes > 5242880
    or char_length(btrim(p_nome_original)) not between 1 and 200
    or char_length(coalesce(p_descricao, '')) > 500 then
    raise exception 'anexo invalido' using errcode = '22023';
  end if;
  if (select count(*) from public.anexos_prontuario where prontuario_id = p_prontuario_id) >= 10 then
    raise exception 'limite de anexos atingido' using errcode = '54000';
  end if;

  select lower(metadata->>'mimetype'), (metadata->>'size')::bigint
  into v_mime_real, v_tamanho_real
  from storage.objects
  where bucket_id = 'documentos-paciente' and name = p_path;

  if not found then
    raise exception 'arquivo nao encontrado' using errcode = 'P0002';
  end if;
  if v_mime_real is distinct from lower(p_mime_type)
    or v_tamanho_real is distinct from p_tamanho_bytes then
    raise exception 'metadados do anexo divergentes' using errcode = '22023';
  end if;

  insert into public.anexos_prontuario (
    prontuario_id, categoria, nome_original, mime_type, tamanho_bytes,
    descricao, path, criado_por
  ) values (
    p_prontuario_id, p_categoria, btrim(p_nome_original), p_mime_type, p_tamanho_bytes,
    nullif(btrim(coalesce(p_descricao, '')), ''), p_path, v_usuario_id
  )
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.remover_meu_anexo_prontuario(
  p_prontuario_id uuid,
  p_anexo_id uuid
)
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_path text;
begin
  select a.path into v_path
  from public.anexos_prontuario a
  join public.prontuarios_minimos pr on pr.id = a.prontuario_id
  join public.plantoes pl on pl.id = pr.plantao_id
  where a.id = p_anexo_id
    and a.prontuario_id = p_prontuario_id
    and pr.profissional_id = auth.uid()
    and pr.status = 'rascunho'
    and pl.status = 'em_andamento'
  for update of a;

  if not found then
    raise exception 'anexo nao encontrado ou bloqueado' using errcode = 'P0002';
  end if;

  delete from public.anexos_prontuario where id = p_anexo_id;
  return v_path;
end;
$$;

revoke all on function public.usuario_pode_ler_anexo_prontuario(text) from public, anon;
revoke all on function public.confirmar_meu_anexo_prontuario(
  uuid, text, varchar, varchar, varchar, bigint, varchar
) from public, anon;
revoke all on function public.remover_meu_anexo_prontuario(uuid, uuid) from public, anon;
grant execute on function public.usuario_pode_ler_anexo_prontuario(text) to authenticated;
grant execute on function public.confirmar_meu_anexo_prontuario(
  uuid, text, varchar, varchar, varchar, bigint, varchar
) to authenticated;
grant execute on function public.remover_meu_anexo_prontuario(uuid, uuid) to authenticated;

