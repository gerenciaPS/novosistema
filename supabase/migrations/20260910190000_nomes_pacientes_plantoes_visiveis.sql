create or replace function public.nomes_pacientes_plantoes_visiveis(p_plantao_ids uuid[])
returns table (plantao_id uuid, paciente_nome text)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select plantao.id, paciente.nome_completo::text
  from public.plantoes plantao
  join public.pacientes paciente on paciente.id = plantao.paciente_id
  where auth.uid() is not null
    and plantao.id = any(coalesce(p_plantao_ids, array[]::uuid[]))
    and plantao.deletado_em is null
    and paciente.deletado_em is null
    and (
      plantao.familia_id = auth.uid()
      or plantao.profissional_id = auth.uid()
      or (
        plantao.tipo_solicitacao = 'demanda_aberta'
        and plantao.status in ('vago', 'interesse_manifestado')
      )
    );
$$;

revoke all on function public.nomes_pacientes_plantoes_visiveis(uuid[])
  from public, anon, authenticated;
grant execute on function public.nomes_pacientes_plantoes_visiveis(uuid[])
  to authenticated;

