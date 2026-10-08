drop policy if exists plantoes_participantes_select on public.plantoes;

create policy plantoes_participantes_select
on public.plantoes for select to authenticated
using (
  deletado_em is null
  and (
    familia_id = (select auth.uid())
    or profissional_id = (select auth.uid())
    or (
      tipo_solicitacao = 'demanda_aberta'
      and status in ('vago', 'interesse_manifestado')
      and exists (
        select 1
        from public.usuarios usuario
        where usuario.id = (select auth.uid())
          and usuario.tipo in ('cuidador', 'tecnico', 'enfermeiro')
          and usuario.perfil_completo
          and usuario.deletado_em is null
      )
    )
  )
);

create or replace function public.nomes_pacientes_plantoes_visiveis(p_plantao_ids uuid[])
returns table (plantao_id uuid, paciente_nome text)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    plantao.id,
    case
      when plantao.familia_id = auth.uid() or plantao.profissional_id = auth.uid()
        then paciente.nome_completo::text
      else concat(
        split_part(trim(paciente.nome_completo), ' ', 1),
        case
          when position(' ' in trim(paciente.nome_completo)) > 0
            then concat(
              ' ',
              upper(left(regexp_replace(trim(paciente.nome_completo), '^.*\\s+', ''), 1)),
              '.'
            )
          else ''
        end
      )
    end as paciente_nome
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
        and exists (
          select 1
          from public.usuarios usuario
          where usuario.id = auth.uid()
            and usuario.tipo in ('cuidador', 'tecnico', 'enfermeiro')
            and usuario.perfil_completo
            and usuario.deletado_em is null
        )
      )
    );
$$;

revoke all on function public.nomes_pacientes_plantoes_visiveis(uuid[])
  from public, anon, authenticated;
grant execute on function public.nomes_pacientes_plantoes_visiveis(uuid[])
  to authenticated;
