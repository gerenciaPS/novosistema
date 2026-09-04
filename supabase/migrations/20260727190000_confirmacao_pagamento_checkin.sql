-- Modulo 08: confirmacao idempotente da cobranca hospedada apos o check-in.

alter table public.pagamentos
  add column confirmacao_checkin_status varchar(25) not null default 'aguardando_checkin'
    check (confirmacao_checkin_status in ('aguardando_checkin','pagamento_pendente','confirmado')),
  add column confirmado_checkin_em timestamptz;

create or replace function public.confirmar_pagamento_apos_checkin()
returns trigger language plpgsql security invoker set search_path = public, pg_temp as $$
begin
  if new.status = 'em_andamento' and old.status is distinct from 'em_andamento' then
    update public.pagamentos
    set confirmacao_checkin_status = case
          when status in ('RECEIVED','CONFIRMED') then 'confirmado'
          else 'pagamento_pendente'
        end,
        confirmado_checkin_em = case
          when status in ('RECEIVED','CONFIRMED') then coalesce(confirmado_checkin_em, now())
          else confirmado_checkin_em
        end
    where plantao_id = new.id and confirmacao_checkin_status <> 'confirmado';
  end if;
  return new;
end;
$$;
create trigger plantoes_confirmar_pagamento_checkin after update of status on public.plantoes
for each row execute function public.confirmar_pagamento_apos_checkin();

create or replace function public.sincronizar_confirmacao_pagamento_checkin()
returns trigger language plpgsql security invoker set search_path = public, pg_temp as $$
begin
  if new.status in ('RECEIVED','CONFIRMED') and old.status not in ('RECEIVED','CONFIRMED')
    and exists (
      select 1 from public.plantoes p where p.id = new.plantao_id and p.status in ('em_andamento','finalizado')
    ) then
    new.confirmacao_checkin_status := 'confirmado';
    new.confirmado_checkin_em := coalesce(new.confirmado_checkin_em, now());
  end if;
  return new;
end;
$$;
create trigger pagamentos_sincronizar_confirmacao_checkin before update of status on public.pagamentos
for each row execute function public.sincronizar_confirmacao_pagamento_checkin();
