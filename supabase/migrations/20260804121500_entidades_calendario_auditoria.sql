-- Separa familiar e observacao como entidades auditaveis, preservando colunas legadas do MVP.

create table public.coberturas_familiares_espaco (
  id uuid primary key default gen_random_uuid(),
  espaco_id uuid not null references public.espacos_escala(id) on delete cascade,
  familia_id uuid not null references public.usuarios(id) on delete cascade,
  nome varchar(120) not null,
  vinculo varchar(80) not null,
  telefone varchar(20) not null,
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  encerrado_em timestamptz
);

create unique index coberturas_familiares_espaco_ativa_idx
on public.coberturas_familiares_espaco (espaco_id)
where ativo;

create table public.observacoes_espaco_escala (
  id uuid primary key default gen_random_uuid(),
  espaco_id uuid not null references public.espacos_escala(id) on delete cascade,
  familia_id uuid not null references public.usuarios(id) on delete cascade,
  autor_id uuid references public.usuarios(id),
  conteudo text not null check (length(conteudo) <= 1000),
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  substituido_em timestamptz
);

create unique index observacoes_espaco_escala_ativa_idx
on public.observacoes_espaco_escala (espaco_id)
where ativo;

create table public.auditoria_espacos_escala (
  id uuid primary key default gen_random_uuid(),
  espaco_id uuid not null references public.espacos_escala(id) on delete cascade,
  familia_id uuid not null references public.usuarios(id),
  ator_id uuid references public.usuarios(id),
  acao varchar(30) not null check (acao in (
    'familiar_escalado', 'familiar_removido', 'desativado', 'reativado', 'observacao_alterada'
  )),
  estado_anterior jsonb not null default '{}'::jsonb,
  estado_novo jsonb not null default '{}'::jsonb,
  criado_em timestamptz not null default now()
);

alter table public.coberturas_familiares_espaco enable row level security;
alter table public.observacoes_espaco_escala enable row level security;
alter table public.auditoria_espacos_escala enable row level security;

create policy coberturas_familiares_familia_select
on public.coberturas_familiares_espaco for select to authenticated
using (familia_id = (select auth.uid()));

create policy observacoes_espaco_familia_select
on public.observacoes_espaco_escala for select to authenticated
using (familia_id = (select auth.uid()));

create policy auditoria_espacos_familia_select
on public.auditoria_espacos_escala for select to authenticated
using (familia_id = (select auth.uid()));

revoke all on public.coberturas_familiares_espaco, public.observacoes_espaco_escala,
  public.auditoria_espacos_escala from public, anon, authenticated;
grant select on public.coberturas_familiares_espaco, public.observacoes_espaco_escala,
  public.auditoria_espacos_escala to authenticated;
grant all on public.coberturas_familiares_espaco, public.observacoes_espaco_escala,
  public.auditoria_espacos_escala to service_role;

insert into public.coberturas_familiares_espaco (
  espaco_id, familia_id, nome, vinculo, telefone
)
select id, familia_id, familiar_nome, familiar_vinculo, familiar_telefone
from public.espacos_escala
where status = 'familiar'
  and familiar_nome is not null and familiar_vinculo is not null and familiar_telefone is not null;

insert into public.observacoes_espaco_escala (espaco_id, familia_id, conteudo)
select id, familia_id, observacao
from public.espacos_escala
where length(trim(observacao)) > 0;

create function public.sincronizar_entidades_espaco_escala()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_acao varchar;
begin
  if new.status = 'familiar' and (
    old.status is distinct from new.status
    or old.familiar_nome is distinct from new.familiar_nome
    or old.familiar_vinculo is distinct from new.familiar_vinculo
    or old.familiar_telefone is distinct from new.familiar_telefone
  ) then
    update public.coberturas_familiares_espaco
    set ativo = false, encerrado_em = now()
    where espaco_id = new.id and ativo;
    insert into public.coberturas_familiares_espaco (
      espaco_id, familia_id, nome, vinculo, telefone
    ) values (
      new.id, new.familia_id, new.familiar_nome, new.familiar_vinculo, new.familiar_telefone
    );
    v_acao := 'familiar_escalado';
  elsif old.status = 'familiar' and new.status <> 'familiar' then
    update public.coberturas_familiares_espaco
    set ativo = false, encerrado_em = now()
    where espaco_id = new.id and ativo;
    v_acao := 'familiar_removido';
  elsif old.status <> 'desativado' and new.status = 'desativado' then
    v_acao := 'desativado';
  elsif old.status = 'desativado' and new.status <> 'desativado' then
    v_acao := 'reativado';
  end if;

  if old.observacao is distinct from new.observacao then
    update public.observacoes_espaco_escala
    set ativo = false, substituido_em = now()
    where espaco_id = new.id and ativo;
    if length(trim(new.observacao)) > 0 then
      insert into public.observacoes_espaco_escala (
        espaco_id, familia_id, autor_id, conteudo
      ) values (new.id, new.familia_id, auth.uid(), new.observacao);
    end if;
    insert into public.auditoria_espacos_escala (
      espaco_id, familia_id, ator_id, acao, estado_anterior, estado_novo
    ) values (
      new.id, new.familia_id, auth.uid(), 'observacao_alterada',
      jsonb_build_object('observacao', old.observacao),
      jsonb_build_object('observacao', new.observacao)
    );
  end if;

  if v_acao is not null then
    insert into public.auditoria_espacos_escala (
      espaco_id, familia_id, ator_id, acao, estado_anterior, estado_novo
    ) values (
      new.id, new.familia_id, auth.uid(), v_acao,
      jsonb_build_object('status', old.status, 'motivo', old.motivo_desativacao),
      jsonb_build_object('status', new.status, 'motivo', new.motivo_desativacao)
    );
  end if;
  return new;
end;
$$;

create trigger espacos_escala_sincronizar_entidades
after update of status, familiar_nome, familiar_vinculo, familiar_telefone, observacao,
  motivo_desativacao on public.espacos_escala
for each row execute function public.sincronizar_entidades_espaco_escala();

do $$
begin
  if exists (
    select 1
    from (
      select e.escala_id, e.tipo_turno, a.tipo, count(distinct p.profissional_id) quantidade
      from public.plantoes p
      join public.espacos_escala e on e.id = p.espaco_escala_id
      join public.escalas_assistencia a on a.id = e.escala_id
      where p.profissional_id is not null
        and p.status in ('agendado', 'em_andamento', 'finalizado')
      group by e.escala_id, e.tipo_turno, a.tipo
    ) participantes
    where quantidade > case
      when tipo in ('doze_trinta_seis_diurna_um', 'doze_trinta_seis_noturna_um') then 1
      when tipo in ('doze_trinta_seis_diurna_dois', 'doze_trinta_seis_noturna_dois', 'vinte_quatro_horas') then 2
      else quantidade
    end
  ) then
    raise exception 'escalas_existentes_excedem_limite_profissionais';
  end if;
end;
$$;

insert into public.escala_participantes (
  escala_id, profissional_id, tipo_turno, posicao, inicio_vigencia
)
select escala_id, profissional_id, tipo_turno, posicao, data_inicio
from (
  select distinct
    e.escala_id,
    p.profissional_id,
    e.tipo_turno,
    a.data_inicio,
    dense_rank() over (
      partition by e.escala_id, e.tipo_turno order by p.profissional_id
    )::smallint as posicao
  from public.plantoes p
  join public.espacos_escala e on e.id = p.espaco_escala_id
  join public.escalas_assistencia a on a.id = e.escala_id
  where p.profissional_id is not null
    and p.status in ('agendado', 'em_andamento', 'finalizado')
    and e.tipo_turno in ('diurno_12h', 'noturno_12h')
    and a.tipo in (
      'doze_trinta_seis_diurna_um', 'doze_trinta_seis_diurna_dois',
      'doze_trinta_seis_noturna_um', 'doze_trinta_seis_noturna_dois', 'vinte_quatro_horas'
    )
) existentes
on conflict do nothing;
