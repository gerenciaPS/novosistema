-- Modulo 12: preferencias, filas de canais, contatos externos e acesso multidisciplinar.

create extension if not exists pgcrypto with schema extensions;

alter table public.notificacoes drop constraint if exists notificacoes_tipo_check;
alter table public.notificacoes add constraint notificacoes_tipo_check check (tipo in (
  'convite_enviado', 'interesse_manifestado', 'familia_selecionou', 'convite_aceito',
  'convite_recusado', 'checkin_realizado', 'checkout_realizado',
  'presenca_excepcional_solicitada', 'presenca_excepcional_aprovada',
  'presenca_excepcional_recusada', 'plantao_iniciando', 'plantao_finalizado',
  'intercorrencia_registrada', 'pagamento_confirmado', 'avaliacao_recebida', 'estoque_critico'
));
alter table public.notificacoes drop constraint if exists notificacoes_canal_check;
alter table public.notificacoes add constraint notificacoes_canal_check
  check (canal in ('plataforma', 'email', 'push', 'whatsapp'));
alter table public.notificacoes add column if not exists payload jsonb not null default '{}'::jsonb;
alter table public.notificacoes add column if not exists enviada_em timestamptz;
alter table public.notificacoes add column if not exists erro text;
alter table public.notificacoes add column if not exists reforco_de uuid references public.notificacoes(id);
alter table public.notificacoes add column if not exists origem_chave varchar(200);
create unique index notificacoes_origem_chave_idx on public.notificacoes (origem_chave);
create unique index notificacoes_reforco_unico_idx on public.notificacoes (reforco_de)
where reforco_de is not null;

create table public.preferencias_notificacao (
  usuario_id uuid primary key references public.usuarios(id) on delete cascade,
  push boolean not null default true,
  email boolean not null default true,
  whatsapp boolean not null default false,
  tipos_silenciados text[] not null default '{}',
  atualizado_em timestamptz not null default now()
);

create table public.contatos_externos_familia (
  id uuid primary key default gen_random_uuid(),
  familia_id uuid not null references public.usuarios(id) on delete cascade,
  nome varchar(200) not null check (char_length(btrim(nome)) >= 2),
  telefone varchar(20) not null check (telefone ~ '^\+?[1-9][0-9]{9,14}$'),
  parentesco varchar(50),
  receber_checkin boolean not null default true,
  receber_intercorrencia boolean not null default true,
  criado_em timestamptz not null default now(),
  unique (familia_id, telefone)
);

create or replace function public.limitar_contatos_externos_familia()
returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(new.familia_id::text, 0));
  if (select count(*) from public.contatos_externos_familia where familia_id = new.familia_id) >= 5 then
    raise exception 'limite de contatos externos atingido' using errcode = 'P0003';
  end if;
  return new;
end;
$$;
create trigger contatos_externos_limite before insert on public.contatos_externos_familia
for each row execute function public.limitar_contatos_externos_familia();

create table public.assinaturas_web_push (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.usuarios(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  expira_em timestamptz,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create trigger assinaturas_web_push_atualizar_timestamp before update on public.assinaturas_web_push
for each row execute function public.atualizar_timestamp();

create table public.notificacoes_push (
  id uuid primary key default gen_random_uuid(),
  notificacao_id uuid not null references public.notificacoes(id) on delete cascade,
  assinatura_id uuid not null references public.assinaturas_web_push(id) on delete cascade,
  status varchar(20) not null default 'pendente' check (status in ('pendente','enviado','falhou')),
  tentativas integer not null default 0 check (tentativas between 0 and 3),
  proxima_tentativa_em timestamptz not null default now(),
  enviado_em timestamptz,
  ultimo_erro varchar(240),
  criado_em timestamptz not null default now(),
  unique (notificacao_id, assinatura_id)
);
create index notificacoes_push_processamento_idx on public.notificacoes_push
  (status, proxima_tentativa_em, criado_em) where status in ('pendente','falhou');

create table public.notificacoes_whatsapp (
  id uuid primary key default gen_random_uuid(),
  notificacao_id uuid references public.notificacoes(id) on delete cascade,
  contato_id uuid references public.contatos_externos_familia(id) on delete cascade,
  telefone varchar(20) not null,
  template varchar(80) not null,
  parametros jsonb not null default '{}'::jsonb,
  status varchar(20) not null default 'stub' check (status in ('stub','pendente','enviado','falhou')),
  origem_chave varchar(200) not null unique,
  tentativas integer not null default 0 check (tentativas between 0 and 3),
  proxima_tentativa_em timestamptz not null default now(),
  enviado_em timestamptz,
  provedor_id varchar(200),
  ultimo_erro varchar(240),
  criado_em timestamptz not null default now()
);
create index notificacoes_whatsapp_processamento_idx on public.notificacoes_whatsapp
  (status, proxima_tentativa_em, criado_em) where status in ('stub','pendente','falhou');

create or replace function public.enfileirar_canais_notificacao()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_email text;
  v_pref public.preferencias_notificacao%rowtype;
begin
  select * into v_pref from public.preferencias_notificacao where usuario_id = new.usuario_id;
  if new.tipo = any(coalesce(v_pref.tipos_silenciados, '{}')) then return new; end if;

  if coalesce(v_pref.email, true) then
    select email into v_email from public.usuarios where id = new.usuario_id and deletado_em is null;
    if v_email is not null then
      insert into public.notificacoes_email (
        notificacao_id, usuario_id, plantao_id, destinatario, assunto, mensagem
      ) values (new.id, new.usuario_id, new.plantao_id, v_email, new.titulo, new.mensagem)
      on conflict (notificacao_id) do nothing;
    end if;
  end if;

  if coalesce(v_pref.push, true) then
    insert into public.notificacoes_push (notificacao_id, assinatura_id)
    select new.id, a.id from public.assinaturas_web_push a where a.usuario_id = new.usuario_id
    on conflict (notificacao_id, assinatura_id) do nothing;
  end if;
  return new;
end;
$$;
drop trigger if exists notificacoes_enfileirar_email_plantao on public.notificacoes;
create trigger notificacoes_enfileirar_canais after insert on public.notificacoes
for each row execute function public.enfileirar_canais_notificacao();

create or replace function public.notificar_avaliacao_recebida()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  insert into public.notificacoes (
    usuario_id, plantao_id, tipo, titulo, mensagem, origem_chave
  ) values (
    new.avaliado_id, new.plantao_id, 'avaliacao_recebida', 'Nova avaliacao recebida',
    'Uma nova avaliacao foi registrada apos o plantao.', 'avaliacao:' || new.id::text
  ) on conflict (origem_chave) do nothing;
  return new;
end;
$$;
create trigger avaliacoes_notificar_recebimento after insert on public.avaliacoes
for each row execute function public.notificar_avaliacao_recebida();

create or replace function public.notificar_pagamento_confirmado()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare v_plantao public.plantoes%rowtype; v_usuario uuid;
begin
  if new.status not in ('RECEIVED','CONFIRMED') or old.status in ('RECEIVED','CONFIRMED') then return new; end if;
  select * into v_plantao from public.plantoes where id = new.plantao_id;
  foreach v_usuario in array array[v_plantao.familia_id, v_plantao.profissional_id] loop
    if v_usuario is not null then
      insert into public.notificacoes (
        usuario_id, plantao_id, tipo, titulo, mensagem, origem_chave
      ) values (
        v_usuario, new.plantao_id, 'pagamento_confirmado', 'Pagamento confirmado',
        'O pagamento do plantao foi confirmado.', 'pagamento:' || new.id::text || ':' || v_usuario::text
      ) on conflict (origem_chave) do nothing;
    end if;
  end loop;
  return new;
end;
$$;
create trigger pagamentos_notificar_confirmacao after update of status on public.pagamentos
for each row execute function public.notificar_pagamento_confirmado();

create or replace function public.notificar_plantao_finalizado()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare v_usuario uuid;
begin
  if new.status <> 'finalizado' or old.status = 'finalizado' then return new; end if;
  foreach v_usuario in array array[new.familia_id, new.profissional_id] loop
    if v_usuario is not null then
      insert into public.notificacoes (
        usuario_id, plantao_id, tipo, titulo, mensagem, origem_chave
      ) values (
        v_usuario, new.id, 'plantao_finalizado', 'Plantao finalizado',
        'O plantao foi finalizado e o registro esta disponivel.',
        'plantao-finalizado:' || new.id::text || ':' || v_usuario::text
      ) on conflict (origem_chave) do nothing;
    end if;
  end loop;
  return new;
end;
$$;
create trigger plantoes_notificar_finalizacao after update of status on public.plantoes
for each row execute function public.notificar_plantao_finalizado();

create or replace function public.notificar_intercorrencia_prontuario()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare v_familia uuid;
begin
  if nullif(btrim(new.intercorrencias), '') is null or new.intercorrencias is not distinct from old.intercorrencias then
    return new;
  end if;
  select familia_id into v_familia from public.plantoes where id = new.plantao_id;
  if v_familia is not null then
    insert into public.notificacoes (
      usuario_id, plantao_id, tipo, titulo, mensagem, payload, origem_chave
    ) values (
      v_familia, new.plantao_id, 'intercorrencia_registrada', 'Intercorrencia registrada',
      'O profissional registrou uma intercorrencia no prontuario.',
      jsonb_build_object('prontuarioId', new.id),
      'intercorrencia:' || new.id::text || ':' || md5(new.intercorrencias)
    ) on conflict (origem_chave) do nothing;
  end if;
  return new;
end;
$$;
create trigger prontuarios_notificar_intercorrencia after update of intercorrencias
on public.prontuarios_minimos for each row execute function public.notificar_intercorrencia_prontuario();

create table public.acessos_externos_prontuario (
  id uuid primary key default gen_random_uuid(),
  paciente_id uuid not null references public.pacientes(id) on delete cascade,
  familia_id uuid not null references public.usuarios(id) on delete cascade,
  nome varchar(200) not null,
  email varchar(320) not null,
  especialidade varchar(100) not null,
  permissao varchar(30) not null check (permissao in ('leitura','leitura_orientacoes','leitura_edicao')),
  token_hash varchar(64) not null unique,
  senha_hash text not null,
  expira_em timestamptz not null,
  revogado_em timestamptz,
  ultimo_acesso_em timestamptz,
  criado_em timestamptz not null default now()
);
create index acessos_externos_paciente_idx on public.acessos_externos_prontuario
  (paciente_id, criado_em desc);

create table public.orientacoes_externas_prontuario (
  id uuid primary key default gen_random_uuid(),
  acesso_id uuid not null references public.acessos_externos_prontuario(id) on delete cascade,
  prontuario_id uuid not null references public.prontuarios_minimos(id) on delete cascade,
  orientacao text not null check (char_length(btrim(orientacao)) between 3 and 5000),
  criado_em timestamptz not null default now()
);

create table public.auditoria_acesso_externo (
  id uuid primary key default gen_random_uuid(),
  acesso_id uuid not null references public.acessos_externos_prontuario(id) on delete cascade,
  acao varchar(50) not null,
  detalhes jsonb not null default '{}'::jsonb,
  criado_em timestamptz not null default now()
);
create index auditoria_acesso_externo_idx on public.auditoria_acesso_externo
  (acesso_id, criado_em desc);

alter table public.preferencias_notificacao enable row level security;
alter table public.contatos_externos_familia enable row level security;
alter table public.assinaturas_web_push enable row level security;
alter table public.notificacoes_push enable row level security;
alter table public.notificacoes_whatsapp enable row level security;
alter table public.acessos_externos_prontuario enable row level security;
alter table public.orientacoes_externas_prontuario enable row level security;
alter table public.auditoria_acesso_externo enable row level security;

create policy preferencias_proprio_usuario on public.preferencias_notificacao for all to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
create policy contatos_externos_propria_familia on public.contatos_externos_familia for all to authenticated
  using (familia_id = (select auth.uid())) with check (familia_id = (select auth.uid()));
create policy assinaturas_push_proprio_usuario on public.assinaturas_web_push for all to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
create policy notificacoes_push_proprio_usuario on public.notificacoes_push for select to authenticated using (
  exists (select 1 from public.notificacoes n where n.id = notificacao_id and n.usuario_id = (select auth.uid()))
);
create policy whatsapp_propria_familia on public.notificacoes_whatsapp for select to authenticated using (
  exists (select 1 from public.contatos_externos_familia c where c.id = contato_id and c.familia_id = (select auth.uid()))
);
create policy acessos_externos_propria_familia on public.acessos_externos_prontuario for select to authenticated
  using (familia_id = (select auth.uid()));
create policy acessos_externos_revogar_propria_familia on public.acessos_externos_prontuario for update to authenticated
  using (familia_id = (select auth.uid())) with check (familia_id = (select auth.uid()));
create policy orientacoes_externas_propria_familia on public.orientacoes_externas_prontuario for select to authenticated using (
  exists (select 1 from public.acessos_externos_prontuario a where a.id = acesso_id and a.familia_id = (select auth.uid()))
);
create policy auditoria_externa_propria_familia on public.auditoria_acesso_externo for select to authenticated using (
  exists (select 1 from public.acessos_externos_prontuario a where a.id = acesso_id and a.familia_id = (select auth.uid()))
);

revoke all on public.preferencias_notificacao, public.contatos_externos_familia,
  public.assinaturas_web_push, public.notificacoes_push, public.notificacoes_whatsapp,
  public.acessos_externos_prontuario, public.orientacoes_externas_prontuario,
  public.auditoria_acesso_externo from public, anon, authenticated;
grant select, insert, update on public.preferencias_notificacao to authenticated;
grant select, insert, update, delete on public.contatos_externos_familia to authenticated;
grant select, insert, update, delete on public.assinaturas_web_push to authenticated;
grant select on public.notificacoes_push, public.notificacoes_whatsapp,
  public.acessos_externos_prontuario, public.orientacoes_externas_prontuario,
  public.auditoria_acesso_externo to authenticated;
grant update on public.acessos_externos_prontuario to authenticated;
grant all on public.preferencias_notificacao, public.contatos_externos_familia,
  public.assinaturas_web_push, public.notificacoes_push, public.notificacoes_whatsapp,
  public.acessos_externos_prontuario, public.orientacoes_externas_prontuario,
  public.auditoria_acesso_externo to service_role;

create or replace function public.criar_acesso_externo_prontuario(
  p_paciente_id uuid, p_nome text, p_email text, p_especialidade text,
  p_permissao text, p_expira_em timestamptz, p_token text, p_senha text
) returns uuid language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare v_id uuid; v_familia uuid := auth.uid();
begin
  if v_familia is null or not exists (
    select 1 from public.pacientes where id = p_paciente_id and familia_id = v_familia and deletado_em is null
  ) then raise exception 'paciente nao autorizado' using errcode = '42501'; end if;
  if p_expira_em <= now() or p_permissao not in ('leitura','leitura_orientacoes','leitura_edicao') then
    raise exception 'acesso externo invalido' using errcode = '22023';
  end if;
  insert into public.acessos_externos_prontuario (
    paciente_id, familia_id, nome, email, especialidade, permissao,
    token_hash, senha_hash, expira_em
  ) values (
    p_paciente_id, v_familia, btrim(p_nome), lower(btrim(p_email)), btrim(p_especialidade),
    p_permissao, encode(digest(p_token, 'sha256'), 'hex'), crypt(p_senha, gen_salt('bf')), p_expira_em
  ) returning id into v_id;
  insert into public.auditoria_acesso_externo (acesso_id, acao) values (v_id, 'convite_criado');
  return v_id;
end;
$$;

create or replace function public.acessar_prontuario_externo(p_token text, p_senha text)
returns jsonb language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare v_acesso public.acessos_externos_prontuario%rowtype; v_result jsonb;
begin
  select * into v_acesso from public.acessos_externos_prontuario
  where token_hash = encode(digest(p_token, 'sha256'), 'hex')
    and senha_hash = crypt(p_senha, senha_hash) and revogado_em is null and expira_em > now();
  if not found then raise exception 'credenciais externas invalidas' using errcode = '42501'; end if;
  select jsonb_build_object(
    'acessoId', v_acesso.id, 'nome', v_acesso.nome, 'especialidade', v_acesso.especialidade,
    'permissao', v_acesso.permissao, 'expiraEm', v_acesso.expira_em,
    'paciente', jsonb_build_object('id', p.id, 'nomeCompleto', p.nome_completo),
    'prontuarios', coalesce((select jsonb_agg(jsonb_build_object(
      'id', pr.id, 'tipo', pr.tipo, 'status', pr.status, 'descricaoCuidado', pr.descricao_cuidado,
      'intercorrencias', pr.intercorrencias, 'atualizadoEm', pr.atualizado_em
    ) order by pr.atualizado_em desc) from public.prontuarios_minimos pr where pr.paciente_id = p.id), '[]'::jsonb)
  ) into v_result from public.pacientes p where p.id = v_acesso.paciente_id;
  update public.acessos_externos_prontuario set ultimo_acesso_em = now() where id = v_acesso.id;
  insert into public.auditoria_acesso_externo (acesso_id, acao) values (v_acesso.id, 'prontuario_visualizado');
  return v_result;
end;
$$;

create or replace function public.registrar_orientacao_externa(
  p_token text, p_senha text, p_prontuario_id uuid, p_orientacao text
) returns uuid language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare v_acesso public.acessos_externos_prontuario%rowtype; v_id uuid;
begin
  select * into v_acesso from public.acessos_externos_prontuario
  where token_hash = encode(digest(p_token, 'sha256'), 'hex')
    and senha_hash = crypt(p_senha, senha_hash) and revogado_em is null and expira_em > now()
    and permissao in ('leitura_orientacoes','leitura_edicao');
  if not found or not exists (
    select 1 from public.prontuarios_minimos where id = p_prontuario_id and paciente_id = v_acesso.paciente_id
  ) then raise exception 'orientacao externa nao autorizada' using errcode = '42501'; end if;
  insert into public.orientacoes_externas_prontuario (acesso_id, prontuario_id, orientacao)
  values (v_acesso.id, p_prontuario_id, btrim(p_orientacao)) returning id into v_id;
  insert into public.auditoria_acesso_externo (acesso_id, acao, detalhes)
  values (v_acesso.id, 'orientacao_criada', jsonb_build_object('prontuarioId', p_prontuario_id));
  return v_id;
end;
$$;

revoke all on function public.criar_acesso_externo_prontuario(uuid,text,text,text,text,timestamptz,text,text) from public, anon;
grant execute on function public.criar_acesso_externo_prontuario(uuid,text,text,text,text,timestamptz,text,text) to authenticated;
revoke all on function public.acessar_prontuario_externo(text,text) from public;
grant execute on function public.acessar_prontuario_externo(text,text) to anon, authenticated;
revoke all on function public.registrar_orientacao_externa(text,text,uuid,text) from public;
grant execute on function public.registrar_orientacao_externa(text,text,uuid,text) to anon, authenticated;
