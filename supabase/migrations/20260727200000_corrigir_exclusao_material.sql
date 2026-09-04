-- Corrige o soft delete sem expor materiais excluidos pela politica de leitura.

create or replace function public.excluir_material(p_material_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_usuario_id uuid := auth.uid();
  v_alterados integer;
begin
  if v_usuario_id is null then
    raise exception 'usuario nao autenticado' using errcode = '42501';
  end if;

  update public.materiais m
  set deletado_em = now()
  where m.id = p_material_id
    and m.deletado_em is null
    and exists (
      select 1
      from public.pacientes p
      where p.id = m.paciente_id
        and p.familia_id = v_usuario_id
        and p.deletado_em is null
    );

  get diagnostics v_alterados = row_count;
  if v_alterados = 0 then
    raise exception 'material nao encontrado' using errcode = 'P0002';
  end if;
end;
$$;

revoke all on function public.excluir_material(uuid) from public, anon;
grant execute on function public.excluir_material(uuid) to authenticated;
