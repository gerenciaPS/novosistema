-- Preserva registros legados de familias sem perfil, sem fabricar CPF.

alter table public.pagadores_escala drop constraint pagador_familia_coerente;
alter table public.pagadores_escala add constraint pagador_familia_coerente check (
  (
    tipo = 'familia' and familia_id is not null
    and (
      (status = 'ativo' and documento ~ '^\d{11}$')
      or (status in ('pendente', 'inativo') and (documento is null or documento ~ '^\d{11}$'))
    )
  )
  or (
    tipo = 'empresa' and familia_id is null
    and (documento is null or documento ~ '^\d{14}$')
  )
);

insert into public.pagadores_escala (tipo, familia_id, nome, documento, status)
select distinct 'familia', u.id, u.email, null, 'pendente'
from public.usuarios u
where u.tipo = 'familia'
  and u.deletado_em is null
  and (
    exists (select 1 from public.plantoes pl where pl.familia_id = u.id)
    or exists (select 1 from public.escalas_assistencia e where e.familia_id = u.id)
  )
  and not exists (
    select 1 from public.pagadores_escala p
    where p.tipo = 'familia' and p.familia_id = u.id
  );

create or replace function public.validar_pagador_contexto_assistencia()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
declare
  v_pagador public.pagadores_escala%rowtype;
begin
  select * into v_pagador from public.pagadores_escala where id = new.pagador_escala_id;
  if v_pagador.id is null then
    raise exception 'pagador_escala_inexistente' using errcode = 'P0001';
  end if;
  if v_pagador.status <> 'ativo' and not (
    tg_op = 'UPDATE' and old.pagador_escala_id is null and v_pagador.status = 'pendente'
  ) then
    raise exception 'pagador_escala_inativo' using errcode = 'P0001';
  end if;
  if v_pagador.tipo = 'familia' and v_pagador.familia_id <> new.familia_id then
    raise exception 'pagador_familia_incompativel' using errcode = '42501';
  end if;
  return new;
end;
$$;

update public.escalas_assistencia e set pagador_escala_id = p.id
from public.pagadores_escala p
where e.pagador_escala_id is null and p.tipo = 'familia' and p.familia_id = e.familia_id;
update public.plantoes pl set pagador_escala_id = p.id
from public.pagadores_escala p
where pl.pagador_escala_id is null and p.tipo = 'familia' and p.familia_id = pl.familia_id;
