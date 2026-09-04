-- Modulo 06: expoe somente os dados do local necessarios aos participantes do plantao.

create or replace function public.meu_plantao_presenca(p_plantao_id uuid)
returns table (
  id uuid,
  familia_id uuid,
  paciente_id uuid,
  profissional_id uuid,
  status varchar,
  inicio timestamptz,
  fim timestamptz,
  latitude numeric,
  longitude numeric
)
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_usuario_id uuid := auth.uid();
begin
  return query
  select pl.id, pl.familia_id, pl.paciente_id, pl.profissional_id, pl.status,
    pl.inicio, pl.fim, pa.latitude, pa.longitude
  from public.plantoes pl join public.pacientes pa on pa.id = pl.paciente_id
  where pl.id = p_plantao_id and pl.deletado_em is null
    and v_usuario_id in (pl.familia_id, pl.profissional_id);
end;
$$;

revoke all on function public.meu_plantao_presenca(uuid) from public, anon;
grant execute on function public.meu_plantao_presenca(uuid) to authenticated;
