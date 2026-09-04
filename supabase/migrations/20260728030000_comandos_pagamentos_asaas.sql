-- Modulo 08: comandos financeiros de escopo minimo, exclusivos do backend confiavel.

create or replace function public.registrar_customer_familia_asaas(
  p_familia_id uuid,
  p_customer_id varchar
)
returns varchar
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_customer_id varchar;
begin
  if p_customer_id is null or char_length(trim(p_customer_id)) < 3 then
    raise exception 'customer_asaas_invalido' using errcode = '22023';
  end if;
  update public.perfis_familia pf
  set asaas_customer_id = p_customer_id
  where pf.usuario_id = p_familia_id
    and (pf.asaas_customer_id is null or pf.asaas_customer_id = p_customer_id)
  returning pf.asaas_customer_id into v_customer_id;
  if not found then
    raise exception 'perfil_familia_ou_customer_invalido' using errcode = 'P0001';
  end if;
  return v_customer_id;
end;
$$;

create or replace function public.iniciar_cobranca_asaas(
  p_familia_id uuid,
  p_plantao_id uuid,
  p_metodo varchar
)
returns setof public.pagamentos
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_plantao public.plantoes%rowtype;
  v_customer_id varchar;
  v_wallet_id varchar;
  v_pagamento public.pagamentos%rowtype;
begin
  if p_metodo not in ('PIX', 'BOLETO', 'CREDIT_CARD') then
    raise exception 'metodo_pagamento_invalido' using errcode = '22023';
  end if;
  select * into v_plantao from public.plantoes
  where id = p_plantao_id and familia_id = p_familia_id and profissional_id is not null
    and status = 'agendado' and deletado_em is null for update;
  if not found then raise exception 'plantao_pagamento_indisponivel' using errcode = 'P0002'; end if;
  select asaas_customer_id into v_customer_id from public.perfis_familia
  where usuario_id = p_familia_id;
  if v_customer_id is null then
    raise exception 'customer_asaas_ausente' using errcode = 'P0001';
  end if;
  select asaas_wallet_id into v_wallet_id from public.perfis_profissional
  where usuario_id = v_plantao.profissional_id;
  insert into public.pagamentos (
    plantao_id, asaas_external_reference, asaas_customer_id,
    asaas_wallet_id_recebedor, metodo, valor_bruto, taxa_plataforma, valor_liquido
  ) values (
    v_plantao.id, v_plantao.id::text, v_customer_id, v_wallet_id, p_metodo,
    v_plantao.valor_bruto, v_plantao.taxa_plataforma, v_plantao.valor_liquido
  ) on conflict (plantao_id) do nothing;
  select * into v_pagamento from public.pagamentos where plantao_id = v_plantao.id;
  return next v_pagamento;
end;
$$;

create or replace function public.concluir_cobranca_asaas(
  p_familia_id uuid,
  p_pagamento_id uuid,
  p_cobranca_id varchar,
  p_invoice_url text,
  p_boleto_url text,
  p_pix_qr_code text,
  p_pix_copia_cola text
)
returns setof public.pagamentos
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_pagamento public.pagamentos%rowtype;
begin
  update public.pagamentos pg set
    asaas_cobranca_id = p_cobranca_id,
    integracao_status = 'pronto',
    invoice_url = p_invoice_url,
    boleto_url = p_boleto_url,
    pix_qr_code = p_pix_qr_code,
    pix_copia_cola = p_pix_copia_cola,
    ultimo_erro_integracao = null
  where pg.id = p_pagamento_id and exists (
    select 1 from public.plantoes pl
    where pl.id = pg.plantao_id and pl.familia_id = p_familia_id
  ) returning * into v_pagamento;
  if not found then raise exception 'pagamento_nao_encontrado' using errcode = 'P0002'; end if;
  return next v_pagamento;
end;
$$;

create or replace function public.falhar_cobranca_asaas(
  p_familia_id uuid,
  p_pagamento_id uuid,
  p_erro text
)
returns void
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  update public.pagamentos pg set integracao_status = 'falhou',
    ultimo_erro_integracao = left(coalesce(p_erro, 'Falha desconhecida'), 240)
  where pg.id = p_pagamento_id and exists (
    select 1 from public.plantoes pl
    where pl.id = pg.plantao_id and pl.familia_id = p_familia_id
  );
  if not found then raise exception 'pagamento_nao_encontrado' using errcode = 'P0002'; end if;
end;
$$;

create or replace function public.atualizar_estorno_pagamento_asaas(
  p_familia_id uuid,
  p_pagamento_id uuid,
  p_modo varchar,
  p_ocorrido_em timestamptz
)
returns setof public.pagamentos
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_pagamento public.pagamentos%rowtype;
begin
  if p_modo = 'analise_manual' then
    update public.pagamentos pg set estorno_status = 'analise_manual',
      estorno_solicitado_em = p_ocorrido_em
    where pg.id = p_pagamento_id and exists (
      select 1 from public.plantoes pl
      where pl.id = pg.plantao_id and pl.familia_id = p_familia_id
    ) returning * into v_pagamento;
  elsif p_modo = 'cancelado' then
    update public.pagamentos pg set status = 'CANCELLED', estorno_status = 'concluido',
      estornado_em = p_ocorrido_em
    where pg.id = p_pagamento_id and exists (
      select 1 from public.plantoes pl
      where pl.id = pg.plantao_id and pl.familia_id = p_familia_id
    ) returning * into v_pagamento;
  elsif p_modo = 'processando' then
    update public.pagamentos pg set estorno_status = 'processando',
      estorno_solicitado_em = p_ocorrido_em
    where pg.id = p_pagamento_id and exists (
      select 1 from public.plantoes pl
      where pl.id = pg.plantao_id and pl.familia_id = p_familia_id
    ) returning * into v_pagamento;
  else
    raise exception 'modo_estorno_invalido' using errcode = '22023';
  end if;
  if v_pagamento.id is null then
    raise exception 'pagamento_nao_encontrado' using errcode = 'P0002';
  end if;
  return next v_pagamento;
end;
$$;

revoke all on function public.registrar_customer_familia_asaas(uuid, varchar)
  from public, anon, authenticated;
revoke all on function public.iniciar_cobranca_asaas(uuid, uuid, varchar)
  from public, anon, authenticated;
revoke all on function public.concluir_cobranca_asaas(
  uuid, uuid, varchar, text, text, text, text
) from public, anon, authenticated;
revoke all on function public.falhar_cobranca_asaas(uuid, uuid, text)
  from public, anon, authenticated;
revoke all on function public.atualizar_estorno_pagamento_asaas(uuid, uuid, varchar, timestamptz)
  from public, anon, authenticated;

grant execute on function public.registrar_customer_familia_asaas(uuid, varchar) to service_role;
grant execute on function public.iniciar_cobranca_asaas(uuid, uuid, varchar) to service_role;
grant execute on function public.concluir_cobranca_asaas(
  uuid, uuid, varchar, text, text, text, text
) to service_role;
grant execute on function public.falhar_cobranca_asaas(uuid, uuid, text) to service_role;
grant execute on function public.atualizar_estorno_pagamento_asaas(
  uuid, uuid, varchar, timestamptz
) to service_role;
