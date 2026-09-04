-- Modulo 08: cobrancas Asaas, webhooks idempotentes e repasse apos contestacao.

alter table public.perfis_familia
  add column asaas_customer_id varchar(100) unique;

alter table public.perfis_profissional
  add column asaas_subaccount_id varchar(100) unique;

create table public.pagamentos (
  id uuid primary key default gen_random_uuid(),
  plantao_id uuid not null unique references public.plantoes(id) on delete restrict,
  asaas_cobranca_id varchar(100) unique,
  asaas_external_reference varchar(100) not null unique,
  asaas_customer_id varchar(100) not null,
  asaas_wallet_id_recebedor varchar(100),
  asaas_transfer_id varchar(100) unique,
  metodo varchar(15) not null check (metodo in ('PIX', 'BOLETO', 'CREDIT_CARD')),
  valor_bruto numeric(10,2) not null check (valor_bruto > 0),
  taxa_plataforma numeric(10,2) not null check (taxa_plataforma >= 0),
  valor_liquido numeric(10,2) not null check (valor_liquido > 0),
  status varchar(20) not null default 'PENDING' check (status in (
    'PENDING', 'RECEIVED', 'CONFIRMED', 'OVERDUE', 'REFUNDED', 'CHARGEBACK', 'CANCELLED'
  )),
  integracao_status varchar(15) not null default 'criando' check (
    integracao_status in ('criando', 'pronto', 'falhou')
  ),
  repasse_status varchar(15) not null default 'pendente' check (
    repasse_status in ('pendente', 'processando', 'concluido', 'falhou', 'bloqueado')
  ),
  estorno_status varchar(20) not null default 'nenhum' check (
    estorno_status in ('nenhum', 'solicitado', 'processando', 'concluido', 'analise_manual', 'falhou')
  ),
  invoice_url text,
  pix_qr_code text,
  pix_copia_cola text,
  boleto_url text,
  contestacao_ate timestamptz,
  pago_em timestamptz,
  transferido_em timestamptz,
  estorno_solicitado_em timestamptz,
  estornado_em timestamptz,
  tentativas_repasse integer not null default 0 check (tentativas_repasse >= 0),
  proxima_tentativa_repasse_em timestamptz not null default now(),
  ultimo_erro_integracao text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create table public.webhooks_asaas (
  id uuid primary key default gen_random_uuid(),
  evento_id varchar(100) not null unique,
  evento varchar(80) not null,
  payload jsonb not null default '{}'::jsonb,
  tentativas integer not null default 0 check (tentativas >= 0),
  processado_em timestamptz,
  erro text,
  criado_em timestamptz not null default now()
);

create index pagamentos_status_idx
on public.pagamentos (status, repasse_status, contestacao_ate);

create index pagamentos_estorno_idx
on public.pagamentos (estorno_status, criado_em)
where estorno_status in ('solicitado', 'falhou');

create index webhooks_asaas_pendentes_idx
on public.webhooks_asaas (criado_em)
where processado_em is null;

create trigger pagamentos_atualizar_timestamp
before update on public.pagamentos
for each row execute function public.atualizar_timestamp();

create or replace function public.iniciar_contestacao_pagamento()
returns trigger
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
begin
  if new.status = 'finalizado' and old.status is distinct from 'finalizado' then
    update public.pagamentos
    set contestacao_ate = coalesce(contestacao_ate, now() + interval '24 hours')
    where plantao_id = new.id;
  end if;
  return new;
end;
$$;

create trigger plantoes_iniciar_contestacao_pagamento
after update of status on public.plantoes
for each row execute function public.iniciar_contestacao_pagamento();

create or replace function public.solicitar_estorno_pagamento_cancelado()
returns trigger
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
begin
  if new.status = 'cancelado' and old.status is distinct from 'cancelado' then
    update public.pagamentos
    set estorno_status = case
          when new.inicio > now() + interval '24 hours' then 'solicitado'
          else 'analise_manual'
        end,
        estorno_solicitado_em = now()
    where plantao_id = new.id
      and status not in ('REFUNDED', 'CANCELLED');
  end if;
  return new;
end;
$$;

create trigger plantoes_solicitar_estorno_pagamento
after update of status on public.plantoes
for each row execute function public.solicitar_estorno_pagamento_cancelado();

create or replace function public.reservar_repasses_asaas(p_limite integer default 20)
returns table (
  pagamento_id uuid,
  wallet_id varchar,
  valor numeric,
  referencia varchar
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  return query
  with elegiveis as (
    select pg.id, coalesce(pg.asaas_wallet_id_recebedor, pp.asaas_wallet_id) as wallet_id
    from public.pagamentos pg
    join public.plantoes pl on pl.id = pg.plantao_id
    join public.prontuarios_minimos pr on pr.plantao_id = pl.id
    join public.perfis_profissional pp on pp.usuario_id = pl.profissional_id
    where pg.status in ('RECEIVED', 'CONFIRMED')
      and pg.repasse_status in ('pendente', 'falhou')
      and pg.estorno_status = 'nenhum'
      and pg.contestacao_ate is not null
      and pg.contestacao_ate <= now()
      and pg.proxima_tentativa_repasse_em <= now()
      and pg.tentativas_repasse < 5
      and coalesce(pg.asaas_wallet_id_recebedor, pp.asaas_wallet_id) is not null
      and pl.status = 'finalizado'
      and pr.status = 'finalizado'
    order by pg.contestacao_ate, pg.criado_em
    for update of pg skip locked
    limit greatest(1, least(p_limite, 100))
  ), reservados as (
    update public.pagamentos pg
    set repasse_status = 'processando',
        tentativas_repasse = pg.tentativas_repasse + 1,
        asaas_wallet_id_recebedor = e.wallet_id
    from elegiveis e
    where pg.id = e.id
    returning pg.id, pg.asaas_wallet_id_recebedor, pg.valor_liquido,
      pg.asaas_external_reference
  )
  select r.id, r.asaas_wallet_id_recebedor, r.valor_liquido, r.asaas_external_reference
  from reservados r;
end;
$$;

alter table public.pagamentos enable row level security;
alter table public.webhooks_asaas enable row level security;

create policy pagamentos_participantes_select
on public.pagamentos for select to authenticated
using (exists (
  select 1
  from public.plantoes pl
  where pl.id = pagamentos.plantao_id
    and (pl.familia_id = (select auth.uid()) or pl.profissional_id = (select auth.uid()))
));

revoke all on public.pagamentos, public.webhooks_asaas from public, anon, authenticated;
grant select on public.pagamentos to authenticated;
grant all on public.pagamentos, public.webhooks_asaas to service_role;

revoke all on function public.reservar_repasses_asaas(integer) from public, anon, authenticated;
grant execute on function public.reservar_repasses_asaas(integer) to service_role;
