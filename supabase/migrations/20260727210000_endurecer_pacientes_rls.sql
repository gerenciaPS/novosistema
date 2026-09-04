-- Remove a necessidade de service_role nas rotas de pacientes.

create or replace function public.excluir_paciente(p_paciente_id uuid)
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

  update public.pacientes
  set deletado_em = now()
  where id = p_paciente_id
    and familia_id = v_usuario_id
    and deletado_em is null;

  get diagnostics v_alterados = row_count;
  if v_alterados = 0 then
    raise exception 'paciente nao encontrado' using errcode = 'P0002';
  end if;
end;
$$;

revoke all on function public.excluir_paciente(uuid) from public, anon;
grant execute on function public.excluir_paciente(uuid) to authenticated;
