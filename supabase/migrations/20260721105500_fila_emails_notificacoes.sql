-- Modulo 05: outbox transacional para emails das notificacoes basicas de plantao.

create table public.notificacoes_email (
  id uuid primary key default gen_random_uuid(),
  notificacao_id uuid not null unique references public.notificacoes(id) on delete cascade,
  usuario_id uuid not null references public.usuarios(id) on delete cascade,
  plantao_id uuid references public.plantoes(id) on delete cascade,
  destinatario varchar(320) not null,
  assunto varchar(160) not null,
  mensagem text not null,
  status varchar(20) not null default 'pendente' check (
    status in ('pendente', 'processando', 'enviado', 'falhou')
  ),
  tentativas integer not null default 0 check (tentativas between 0 and 3),
  proxima_tentativa_em timestamptz not null default now(),
  enviado_em timestamptz,
  provedor_id varchar(160),
  ultimo_erro varchar(240),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create index notificacoes_email_processamento_idx
on public.notificacoes_email (status, proxima_tentativa_em, criado_em)
where status in ('pendente', 'falhou');

create index notificacoes_email_destinatario_enviado_idx
on public.notificacoes_email (destinatario, enviado_em desc)
where status = 'enviado';

create trigger notificacoes_email_atualizar_timestamp
before update on public.notificacoes_email
for each row execute function public.atualizar_timestamp();

create or replace function public.enfileirar_email_notificacao_plantao()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  email_destino text;
begin
  select email into email_destino
  from public.usuarios
  where id = new.usuario_id and deletado_em is null;

  if email_destino is not null then
    insert into public.notificacoes_email (
      notificacao_id,
      usuario_id,
      plantao_id,
      destinatario,
      assunto,
      mensagem
    ) values (
      new.id,
      new.usuario_id,
      new.plantao_id,
      email_destino,
      new.titulo,
      new.mensagem
    );
  end if;

  return new;
end;
$$;

revoke all on function public.enfileirar_email_notificacao_plantao() from public;

create trigger notificacoes_enfileirar_email_plantao
after insert on public.notificacoes
for each row execute function public.enfileirar_email_notificacao_plantao();

alter table public.notificacoes_email enable row level security;

create policy notificacoes_email_usuario_select
on public.notificacoes_email for select to authenticated
using (usuario_id = (select auth.uid()));

revoke all on public.notificacoes_email from public, anon, authenticated;
grant select on public.notificacoes_email to authenticated;
grant all on public.notificacoes_email to service_role;
