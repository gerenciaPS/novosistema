-- Modulo 06: presenca auditavel, excecoes e prontuario minimo inseparavel do plantao.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'checkins', 'checkins', false, 5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create table public.eventos_presenca (
  id uuid primary key default gen_random_uuid(),
  plantao_id uuid not null references public.plantoes(id) on delete cascade,
  profissional_id uuid not null references public.usuarios(id),
  tipo varchar(30) not null check (
    tipo in ('checkin', 'checkout', 'checkin_excepcional', 'checkout_excepcional')
  ),
  foto_url text not null,
  latitude numeric(9,6) not null check (latitude between -90 and 90),
  longitude numeric(9,6) not null check (longitude between -180 and 180),
  distancia_metros numeric(8,2) not null check (distancia_metros >= 0),
  precisao_metros numeric(8,2) check (precisao_metros is null or precisao_metros >= 0),
  registrado_em timestamptz not null default now(),
  aprovado_por_familia_id uuid references public.usuarios(id),
  motivo_excepcional text,
  dispositivo_info jsonb not null default '{}'::jsonb,
  constraint eventos_presenca_excecao_auditada check (
    (tipo in ('checkin', 'checkout') and aprovado_por_familia_id is null and motivo_excepcional is null)
    or
    (tipo in ('checkin_excepcional', 'checkout_excepcional')
      and aprovado_por_familia_id is not null and motivo_excepcional is not null)
  ),
  unique (plantao_id, tipo)
);

create table public.solicitacoes_checkin_excepcional (
  id uuid primary key default gen_random_uuid(),
  plantao_id uuid not null references public.plantoes(id) on delete cascade,
  profissional_id uuid not null references public.usuarios(id),
  tipo varchar(10) not null check (tipo in ('checkin', 'checkout')),
  motivo text not null check (char_length(trim(motivo)) between 10 and 1000),
  foto_url text not null,
  latitude numeric(9,6) not null check (latitude between -90 and 90),
  longitude numeric(9,6) not null check (longitude between -180 and 180),
  distancia_metros numeric(8,2) not null check (distancia_metros >= 0),
  precisao_metros numeric(8,2) check (precisao_metros is null or precisao_metros >= 0),
  dispositivo_info jsonb not null default '{}'::jsonb,
  assinatura_hash text,
  status varchar(20) not null default 'pendente' check (
    status in ('pendente', 'aprovada', 'recusada', 'expirada')
  ),
  solicitado_em timestamptz not null default now(),
  respondido_em timestamptz,
  respondido_por uuid references public.usuarios(id),
  constraint solicitacoes_resposta_com_autor check (
    (status = 'pendente' and respondido_em is null and respondido_por is null)
    or (status <> 'pendente' and respondido_em is not null)
  ),
  constraint solicitacoes_checkout_com_assinatura check (
    tipo <> 'checkout' or assinatura_hash is not null
  )
);

create unique index solicitacoes_presenca_pendente_unica_idx
on public.solicitacoes_checkin_excepcional (plantao_id, tipo)
where status = 'pendente';

create table public.prontuarios_minimos (
  id uuid primary key default gen_random_uuid(),
  plantao_id uuid not null unique references public.plantoes(id) on delete cascade,
  paciente_id uuid not null references public.pacientes(id),
  profissional_id uuid not null references public.usuarios(id),
  status varchar(20) not null default 'rascunho' check (status in ('rascunho', 'finalizado')),
  descricao_cuidado text not null default '',
  intercorrencias text not null default '',
  tarefas_executadas boolean not null default false,
  assinatura_hash text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  finalizado_em timestamptz,
  constraint prontuario_finalizado_completo check (
    status <> 'finalizado' or (
      char_length(trim(descricao_cuidado)) >= 10
      and tarefas_executadas
      and assinatura_hash is not null
      and finalizado_em is not null
    )
  )
);

create table public.auditoria_presenca (
  id uuid primary key default gen_random_uuid(),
  plantao_id uuid not null references public.plantoes(id) on delete cascade,
  usuario_id uuid not null references public.usuarios(id),
  acao varchar(50) not null check (acao in (
    'checkin_registrado', 'checkout_registrado', 'excecao_solicitada',
    'excecao_aprovada', 'excecao_recusada', 'prontuario_atualizado',
    'prontuario_finalizado'
  )),
  detalhes jsonb not null default '{}'::jsonb,
  criado_em timestamptz not null default now()
);

create index eventos_presenca_plantao_idx on public.eventos_presenca (plantao_id, registrado_em);
create index solicitacoes_presenca_familia_idx
on public.solicitacoes_checkin_excepcional (status, solicitado_em desc);
create index prontuarios_minimos_profissional_idx
on public.prontuarios_minimos (profissional_id, status);
create index auditoria_presenca_plantao_idx
on public.auditoria_presenca (plantao_id, criado_em desc);

create trigger prontuarios_minimos_atualizar_timestamp
before update on public.prontuarios_minimos
for each row execute function public.atualizar_timestamp();

alter table public.eventos_presenca enable row level security;
alter table public.solicitacoes_checkin_excepcional enable row level security;
alter table public.prontuarios_minimos enable row level security;
alter table public.auditoria_presenca enable row level security;

create policy eventos_presenca_participantes_select
on public.eventos_presenca for select to authenticated
using (exists (
  select 1 from public.plantoes p
  where p.id = eventos_presenca.plantao_id
    and p.deletado_em is null
    and (p.familia_id = (select auth.uid()) or p.profissional_id = (select auth.uid()))
));

create policy eventos_presenca_profissional_insert
on public.eventos_presenca for insert to authenticated
with check (
  profissional_id = (select auth.uid())
  and exists (
    select 1 from public.plantoes p
    where p.id = eventos_presenca.plantao_id
      and p.profissional_id = (select auth.uid())
      and p.status in ('agendado', 'em_andamento')
      and p.deletado_em is null
  )
);

create policy solicitacoes_presenca_participantes_select
on public.solicitacoes_checkin_excepcional for select to authenticated
using (exists (
  select 1 from public.plantoes p
  where p.id = solicitacoes_checkin_excepcional.plantao_id
    and p.deletado_em is null
    and (p.familia_id = (select auth.uid()) or p.profissional_id = (select auth.uid()))
));

create policy solicitacoes_presenca_profissional_insert
on public.solicitacoes_checkin_excepcional for insert to authenticated
with check (
  profissional_id = (select auth.uid())
  and exists (
    select 1 from public.plantoes p
    where p.id = solicitacoes_checkin_excepcional.plantao_id
      and p.profissional_id = (select auth.uid())
      and p.deletado_em is null
  )
);

create policy solicitacoes_presenca_familia_update
on public.solicitacoes_checkin_excepcional for update to authenticated
using (exists (
  select 1 from public.plantoes p
  where p.id = solicitacoes_checkin_excepcional.plantao_id
    and p.familia_id = (select auth.uid())
    and p.deletado_em is null
))
with check (exists (
  select 1 from public.plantoes p
  where p.id = solicitacoes_checkin_excepcional.plantao_id
    and p.familia_id = (select auth.uid())
    and p.deletado_em is null
));

create policy prontuarios_minimos_participantes_select
on public.prontuarios_minimos for select to authenticated
using (exists (
  select 1 from public.plantoes p
  where p.id = prontuarios_minimos.plantao_id
    and p.deletado_em is null
    and (p.familia_id = (select auth.uid()) or p.profissional_id = (select auth.uid()))
));

create policy prontuarios_minimos_profissional_insert
on public.prontuarios_minimos for insert to authenticated
with check (
  profissional_id = (select auth.uid())
  and exists (
    select 1 from public.plantoes p
    where p.id = prontuarios_minimos.plantao_id
      and p.profissional_id = (select auth.uid())
      and p.status = 'em_andamento'
      and p.deletado_em is null
  )
);

create policy prontuarios_minimos_profissional_update
on public.prontuarios_minimos for update to authenticated
using (
  profissional_id = (select auth.uid())
  and status = 'rascunho'
  and exists (
    select 1 from public.plantoes p
    where p.id = prontuarios_minimos.plantao_id
      and p.profissional_id = (select auth.uid())
      and p.status = 'em_andamento'
      and p.deletado_em is null
  )
)
with check (profissional_id = (select auth.uid()));

create policy auditoria_presenca_participantes_select
on public.auditoria_presenca for select to authenticated
using (exists (
  select 1 from public.plantoes p
  where p.id = auditoria_presenca.plantao_id
    and p.deletado_em is null
    and (p.familia_id = (select auth.uid()) or p.profissional_id = (select auth.uid()))
));

alter table public.notificacoes drop constraint if exists notificacoes_tipo_check;
alter table public.notificacoes add constraint notificacoes_tipo_check check (
  tipo in (
    'convite_enviado', 'interesse_manifestado', 'familia_selecionou',
    'convite_aceito', 'convite_recusado', 'checkin_realizado',
    'checkout_realizado', 'presenca_excepcional_solicitada',
    'presenca_excepcional_aprovada', 'presenca_excepcional_recusada'
  )
);

revoke all on public.eventos_presenca, public.solicitacoes_checkin_excepcional,
  public.prontuarios_minimos, public.auditoria_presenca
from public, anon, authenticated;

grant select, insert on public.eventos_presenca to authenticated;
grant select, insert, update on public.solicitacoes_checkin_excepcional to authenticated;
grant select, insert, update on public.prontuarios_minimos to authenticated;
grant select on public.auditoria_presenca to authenticated;
grant all on public.eventos_presenca, public.solicitacoes_checkin_excepcional,
  public.prontuarios_minimos, public.auditoria_presenca
to service_role;
