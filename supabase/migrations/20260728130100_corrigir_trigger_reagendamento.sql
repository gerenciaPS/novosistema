-- O gatilho precisa encerrar solicitacoes mesmo em transicoes feitas por integracoes internas.

create or replace function public.expirar_reagendamento_ao_mudar_plantao()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.status = 'agendado' and new.status <> 'agendado' then
    update public.solicitacoes_reagendamento_plantao
    set status = 'expirada', respondido_em = now()
    where plantao_id = new.id and status = 'pendente';
  end if;
  return new;
end;
$$;

revoke all on function public.expirar_reagendamento_ao_mudar_plantao()
  from public, anon, authenticated;
