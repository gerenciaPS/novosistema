-- Modulo 11: foto privada opcional para identificacao visual do material.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'fotos-materiais', 'fotos-materiais', false, 5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create or replace function public.usuario_pode_ler_foto_material(p_path text)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.materiais m
    join public.pacientes p on p.id = m.paciente_id
    where m.foto_url = p_path
      and m.deletado_em is null
      and p.deletado_em is null
      and (
        p.familia_id = auth.uid()
        or exists (
          select 1 from public.plantoes pl
          where pl.paciente_id = p.id
            and pl.profissional_id = auth.uid()
            and pl.status = 'em_andamento'
            and pl.deletado_em is null
        )
      )
  );
$$;

drop policy if exists fotos_materiais_participantes_select on storage.objects;
create policy fotos_materiais_participantes_select
on storage.objects for select to authenticated
using (
  bucket_id = 'fotos-materiais'
  and public.usuario_pode_ler_foto_material(name)
);

drop policy if exists fotos_materiais_familia_insert on storage.objects;
create policy fotos_materiais_familia_insert
on storage.objects for insert to authenticated
with check (
  bucket_id = 'fotos-materiais'
  and (storage.foldername(name))[1] = auth.uid()::text
  and exists (
    select 1 from public.usuarios u
    where u.id = auth.uid() and u.tipo = 'familia' and u.deletado_em is null
  )
);

drop policy if exists fotos_materiais_familia_delete on storage.objects;
create policy fotos_materiais_familia_delete
on storage.objects for delete to authenticated
using (
  bucket_id = 'fotos-materiais'
  and (storage.foldername(name))[1] = auth.uid()::text
);

create or replace function public.confirmar_minha_foto_material(
  p_material_id uuid,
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
  v_mime_real text;
  v_tamanho_real bigint;
begin
  if v_usuario_id is null
    or p_path not like v_usuario_id::text || '/' || p_material_id::text || '/%'
    or p_mime_type not in ('image/jpeg', 'image/png', 'image/webp')
    or p_tamanho_bytes <= 0 or p_tamanho_bytes > 5242880 then
    raise exception 'arquivo de material invalido' using errcode = '22023';
  end if;

  select lower(metadata->>'mimetype'), (metadata->>'size')::bigint
  into v_mime_real, v_tamanho_real
  from storage.objects
  where bucket_id = 'fotos-materiais' and name = p_path;
  if not found then
    raise exception 'arquivo de material nao encontrado' using errcode = 'P0002';
  end if;
  if v_mime_real is distinct from lower(p_mime_type)
    or v_tamanho_real is distinct from p_tamanho_bytes then
    raise exception 'metadados da foto divergentes' using errcode = '22023';
  end if;

  select m.foto_url into v_path_anterior
  from public.materiais m
  join public.pacientes p on p.id = m.paciente_id
  where m.id = p_material_id
    and m.deletado_em is null
    and p.familia_id = v_usuario_id
    and p.deletado_em is null
  for update of m;
  if not found then
    raise exception 'material nao encontrado' using errcode = 'P0002';
  end if;

  update public.materiais set foto_url = p_path where id = p_material_id;
  return v_path_anterior;
end;
$$;

create or replace function public.remover_minha_foto_material(p_material_id uuid)
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_path text;
begin
  select m.foto_url into v_path
  from public.materiais m
  join public.pacientes p on p.id = m.paciente_id
  where m.id = p_material_id
    and m.deletado_em is null
    and p.familia_id = auth.uid()
    and p.deletado_em is null
  for update of m;
  if not found then
    raise exception 'material nao encontrado' using errcode = 'P0002';
  end if;
  update public.materiais set foto_url = null where id = p_material_id;
  return v_path;
end;
$$;

revoke all on function public.usuario_pode_ler_foto_material(text) from public, anon;
revoke all on function public.confirmar_minha_foto_material(uuid, text, varchar, bigint)
  from public, anon;
revoke all on function public.remover_minha_foto_material(uuid) from public, anon;
grant execute on function public.usuario_pode_ler_foto_material(text) to authenticated;
grant execute on function public.confirmar_minha_foto_material(uuid, text, varchar, bigint)
  to authenticated;
grant execute on function public.remover_minha_foto_material(uuid) to authenticated;

