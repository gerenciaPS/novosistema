-- Modulo 05: notificacoes internas basicas para o ciclo de plantao.

create table public.notificacoes (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.usuarios(id) on delete cascade,
  plantao_id uuid references public.plantoes(id) on delete cascade,
  tipo varchar(40) not null check (
    tipo in (
      'convite_enviado',
      'interesse_manifestado',
      'familia_selecionou',
      'convite_aceito',
      'convite_recusado'
    )
  ),
  titulo varchar(120) not null,
  mensagem text not null,
  canal varchar(20) not null default 'plataforma' check (canal = 'plataforma'),
  lida_em timestamptz,
  criado_em timestamptz not null default now()
);

create index notificacoes_usuario_criado_idx
on public.notificacoes (usuario_id, criado_em desc);

create index notificacoes_plantao_idx on public.notificacoes (plantao_id);

alter table public.notificacoes enable row level security;

create policy notificacoes_usuario_select
on public.notificacoes for select to authenticated
using (usuario_id = (select auth.uid()));

create policy notificacoes_usuario_update
on public.notificacoes for update to authenticated
using (usuario_id = (select auth.uid()))
with check (usuario_id = (select auth.uid()));

revoke all on public.notificacoes from public, anon, authenticated;
grant select, update on public.notificacoes to authenticated;
grant all on public.notificacoes to service_role;
