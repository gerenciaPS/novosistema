-- Modulo 03: foto opcional do cliente assistido em Storage privado.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'fotos-pacientes', 'fotos-pacientes', false, 5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists fotos_pacientes_familia_select on storage.objects;
create policy fotos_pacientes_familia_select
on storage.objects for select to authenticated
using (
  bucket_id = 'fotos-pacientes'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists fotos_pacientes_familia_insert on storage.objects;
create policy fotos_pacientes_familia_insert
on storage.objects for insert to authenticated
with check (
  bucket_id = 'fotos-pacientes'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists fotos_pacientes_familia_delete on storage.objects;
create policy fotos_pacientes_familia_delete
on storage.objects for delete to authenticated
using (
  bucket_id = 'fotos-pacientes'
  and (storage.foldername(name))[1] = auth.uid()::text
);

create or replace function public.confirmar_minha_foto_paciente(
  p_paciente_id uuid,
  p_path text,
  p_mime_type varchar,
  p_tamanho_bytes bigint
)
returns text
language plpgsql
security definer
set search_path = public, storage, pg_temp
as $$
declare
  v_usuario_id uuid := auth.uid();
  v_path_anterior text;
begin
  if v_usuario_id is null then
    raise exception 'autenticacao obrigatoria' using errcode = '42501';
  end if;
  if p_path not like v_usuario_id::text || '/' || p_paciente_id::text || '/%'
    or p_mime_type not in ('image/jpeg', 'image/png', 'image/webp')
    or p_tamanho_bytes <= 0 or p_tamanho_bytes > 5242880 then
    raise exception 'arquivo de foto invalido' using errcode = '22023';
  end if;
  if not exists (
    select 1 from storage.objects
    where bucket_id = 'fotos-pacientes' and name = p_path
  ) then
    raise exception 'arquivo de foto nao encontrado' using errcode = 'P0002';
  end if;

  select foto_url into v_path_anterior
  from public.pacientes
  where id = p_paciente_id and familia_id = v_usuario_id and deletado_em is null;
  if not found then
    raise exception 'cliente assistido nao encontrado' using errcode = 'P0002';
  end if;

  update public.pacientes
  set foto_url = p_path
  where id = p_paciente_id and familia_id = v_usuario_id and deletado_em is null;
  return v_path_anterior;
end;
$$;

-- Retorna e remove a referencia; o objeto e apagado em seguida com o JWT da familia.
create or replace function public.remover_minha_foto_paciente(p_paciente_id uuid)
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_path text;
begin
  select foto_url into v_path
  from public.pacientes
  where id = p_paciente_id and familia_id = auth.uid() and deletado_em is null;
  if not found then
    raise exception 'cliente assistido nao encontrado' using errcode = 'P0002';
  end if;
  update public.pacientes
  set foto_url = null
  where id = p_paciente_id and familia_id = auth.uid() and deletado_em is null;
  return v_path;
end;
$$;

revoke all on function public.confirmar_minha_foto_paciente(uuid, text, varchar, bigint) from public;
revoke all on function public.remover_minha_foto_paciente(uuid) from public;
grant execute on function public.confirmar_minha_foto_paciente(uuid, text, varchar, bigint) to authenticated;
grant execute on function public.remover_minha_foto_paciente(uuid) to authenticated;
