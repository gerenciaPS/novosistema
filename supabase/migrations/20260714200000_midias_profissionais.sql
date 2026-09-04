-- Modulo 02: Storage privado e conclusao do perfil profissional por evidencias.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('fotos-perfil', 'fotos-perfil', false, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  (
    'videos-apresentacao', 'videos-apresentacao', false, 157286400,
    array['video/mp4', 'video/webm', 'video/quicktime']
  ),
  (
    'documentos-profissional', 'documentos-profissional', false, 10485760,
    array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
  )
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

alter table public.perfis_profissional
add column video_apresentacao_duracao_segundos integer
check (
  video_apresentacao_duracao_segundos is null
  or video_apresentacao_duracao_segundos between 60 and 180
);

create table public.documentos_profissional (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.usuarios(id) on delete cascade,
  tipo varchar(40) not null check (
    tipo in (
      'identificacao_frente', 'identificacao_verso', 'comprovante_endereco',
      'registro_profissional'
    )
  ),
  storage_path text not null,
  mime_type varchar(50) not null,
  tamanho_bytes bigint not null check (tamanho_bytes > 0 and tamanho_bytes <= 10485760),
  status varchar(20) not null default 'auto_aprovado' check (status in ('auto_aprovado', 'rejeitado')),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (usuario_id, tipo)
);

create trigger documentos_profissional_atualizar_timestamp
before update on public.documentos_profissional
for each row execute function public.atualizar_timestamp();

alter table public.documentos_profissional enable row level security;
revoke all on public.documentos_profissional from public, anon, authenticated;
grant all on public.documentos_profissional to service_role;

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
  v_bucket varchar;
  v_documentos_ok boolean;
begin
  select u.tipo into v_tipo_usuario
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
      'registro_profissional'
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
      v_tipo_usuario = 'cuidador'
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
