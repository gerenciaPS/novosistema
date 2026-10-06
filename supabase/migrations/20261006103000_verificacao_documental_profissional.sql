-- Substitui a aprovacao automatica de documentos por revisao administrativa auditavel.

alter table public.documentos_profissional
  drop constraint if exists documentos_profissional_status_check;

update public.documentos_profissional
set status = 'aprovado'
where status = 'auto_aprovado';

alter table public.documentos_profissional
  alter column status set default 'em_analise';

alter table public.documentos_profissional
  add constraint documentos_profissional_status_check
  check (status in ('em_analise', 'aprovado', 'rejeitado')),
  add column motivo_rejeicao text,
  add column revisado_por uuid references public.usuarios(id) on delete set null,
  add column revisado_em timestamptz;

update public.documentos_profissional
set motivo_rejeicao = 'Documento rejeitado antes da revisao administrativa atual.'
where status = 'rejeitado';

alter table public.documentos_profissional
  add constraint documentos_profissional_motivo_rejeicao_check check (
    status <> 'rejeitado'
    or char_length(trim(coalesce(motivo_rejeicao, ''))) between 10 and 1000
  );

create or replace function public.confirmar_midia_profissional(
  p_usuario_id uuid,
  p_tipo varchar,
  p_path text,
  p_mime_type varchar,
  p_tamanho_bytes bigint,
  p_tipo_documento varchar default null,
  p_duracao_segundos integer default null
)
returns void
language plpgsql
security definer
set search_path = public, storage, pg_temp
as $$
declare
  v_tipo_usuario varchar;
  v_conselho varchar;
  v_bucket varchar;
  v_documentos_ok boolean;
begin
  select u.tipo, p.conselho into v_tipo_usuario, v_conselho
  from public.usuarios u
  join public.perfis_profissional p on p.usuario_id = u.id
  where u.id = p_usuario_id and u.deletado_em is null;

  if v_tipo_usuario is null
    or v_tipo_usuario not in ('cuidador', 'tecnico', 'enfermeiro', 'assistente') then
    raise exception 'perfil profissional nao encontrado' using errcode = '42501';
  end if;
  if p_path not like p_usuario_id::text || '/%' then
    raise exception 'caminho de upload invalido' using errcode = '42501';
  end if;

  v_bucket := case p_tipo
    when 'foto_ao_vivo' then 'fotos-perfil'
    when 'video_apresentacao' then 'videos-apresentacao'
    when 'documento' then 'documentos-profissional'
    else null
  end;

  if v_bucket is null or not exists (
    select 1 from storage.objects where bucket_id = v_bucket and name = p_path
  ) then
    raise exception 'arquivo de upload nao encontrado' using errcode = 'P0002';
  end if;

  if p_tipo = 'foto_ao_vivo' then
    update public.perfis_profissional set foto_url = p_path where usuario_id = p_usuario_id;
  elsif p_tipo = 'video_apresentacao' then
    if p_duracao_segundos is null or p_duracao_segundos not between 60 and 180 then
      raise exception 'duracao de video invalida' using errcode = '22023';
    end if;
    update public.perfis_profissional set
      video_apresentacao_url = p_path,
      video_apresentacao_duracao_segundos = p_duracao_segundos
    where usuario_id = p_usuario_id;
  elsif p_tipo = 'documento' then
    if p_tipo_documento not in (
      'identificacao_frente', 'identificacao_verso', 'comprovante_endereco',
      'registro_profissional', 'comprovante_formacao', 'certificados_cursos'
    ) then
      raise exception 'tipo de documento invalido' using errcode = '22023';
    end if;
    insert into public.documentos_profissional (
      usuario_id, tipo, storage_path, mime_type, tamanho_bytes, status
    ) values (
      p_usuario_id, p_tipo_documento, p_path, p_mime_type, p_tamanho_bytes, 'em_analise'
    )
    on conflict (usuario_id, tipo) do update set
      storage_path = excluded.storage_path,
      mime_type = excluded.mime_type,
      tamanho_bytes = excluded.tamanho_bytes,
      status = 'em_analise',
      motivo_rejeicao = null,
      revisado_por = null,
      revisado_em = null;
  end if;

  select
    count(*) filter (where tipo in (
      'identificacao_frente', 'identificacao_verso', 'comprovante_endereco'
    ) and status = 'aprovado') = 3
    and (
      v_conselho is null or v_conselho = 'SEM_CONSELHO'
      or count(*) filter (where tipo = 'registro_profissional' and status = 'aprovado') = 1
    )
  into v_documentos_ok
  from public.documentos_profissional
  where usuario_id = p_usuario_id;

  update public.usuarios u set perfil_completo = (
    v_documentos_ok and exists (
      select 1 from public.perfis_profissional p
      where p.usuario_id = p_usuario_id
        and p.foto_url is not null
        and p.video_apresentacao_url is not null
        and p.video_apresentacao_duracao_segundos between 60 and 180
    )
  ) where u.id = p_usuario_id;
end;
$$;

create or replace function public.listar_documentos_profissionais_revisao()
returns table (
  id uuid,
  usuario_id uuid,
  tipo varchar,
  status varchar,
  motivo_rejeicao text,
  atualizado_em timestamptz,
  storage_path text,
  profissional_nome varchar,
  profissional_email varchar,
  profissional_tipo varchar
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not exists (
    select 1 from public.usuarios
    where id = auth.uid() and tipo = 'admin' and deletado_em is null
  ) then
    raise exception 'acesso negado' using errcode = '42501';
  end if;

  return query
  select d.id, d.usuario_id, d.tipo, d.status, d.motivo_rejeicao,
    d.atualizado_em, d.storage_path, p.nome_completo, u.email, u.tipo
  from public.documentos_profissional d
  join public.perfis_profissional p on p.usuario_id = d.usuario_id
  join public.usuarios u on u.id = d.usuario_id
  where u.deletado_em is null
  order by
    case d.status when 'em_analise' then 0 when 'rejeitado' then 1 else 2 end,
    d.atualizado_em asc;
end;
$$;

create or replace function public.revisar_documento_profissional(
  p_documento_id uuid,
  p_status varchar,
  p_motivo text default null
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_admin_id uuid := auth.uid();
  v_documento public.documentos_profissional%rowtype;
  v_conselho varchar;
  v_documentos_ok boolean;
begin
  if not exists (
    select 1 from public.usuarios
    where id = v_admin_id and tipo = 'admin' and deletado_em is null
  ) then
    raise exception 'acesso negado' using errcode = '42501';
  end if;
  if p_status not in ('aprovado', 'rejeitado') then
    raise exception 'status de revisao invalido' using errcode = '22023';
  end if;
  if p_status = 'rejeitado'
    and char_length(trim(coalesce(p_motivo, ''))) not between 10 and 1000 then
    raise exception 'motivo de rejeicao invalido' using errcode = '22023';
  end if;

  select * into v_documento
  from public.documentos_profissional
  where id = p_documento_id
  for update;
  if not found then
    raise exception 'documento nao encontrado' using errcode = 'P0002';
  end if;

  update public.documentos_profissional set
    status = p_status,
    motivo_rejeicao = case when p_status = 'rejeitado' then trim(p_motivo) else null end,
    revisado_por = v_admin_id,
    revisado_em = now()
  where id = p_documento_id;

  select conselho into v_conselho
  from public.perfis_profissional
  where usuario_id = v_documento.usuario_id;

  select
    count(*) filter (where tipo in (
      'identificacao_frente', 'identificacao_verso', 'comprovante_endereco'
    ) and status = 'aprovado') = 3
    and (
      v_conselho is null or v_conselho = 'SEM_CONSELHO'
      or count(*) filter (where tipo = 'registro_profissional' and status = 'aprovado') = 1
    )
  into v_documentos_ok
  from public.documentos_profissional
  where usuario_id = v_documento.usuario_id;

  update public.usuarios u set perfil_completo = (
    v_documentos_ok and exists (
      select 1 from public.perfis_profissional p
      where p.usuario_id = v_documento.usuario_id
        and p.foto_url is not null
        and p.video_apresentacao_url is not null
        and p.video_apresentacao_duracao_segundos between 60 and 180
    )
  ) where u.id = v_documento.usuario_id;

  insert into public.notificacoes (usuario_id, tipo, titulo, mensagem, payload)
  values (
    v_documento.usuario_id,
    case when p_status = 'aprovado' then 'documento_aprovado' else 'documento_rejeitado' end,
    case when p_status = 'aprovado' then 'Documento aprovado' else 'Documento precisa ser reenviado' end,
    case when p_status = 'aprovado'
      then 'A verificacao de um dos seus documentos foi concluida.'
      else 'Revise o motivo informado e envie novamente o documento.' end,
    jsonb_build_object(
      'documentoId', v_documento.id,
      'tipoDocumento', v_documento.tipo,
      'motivo', case when p_status = 'rejeitado' then trim(p_motivo) else null end
    )
  );

  return v_documento.id;
end;
$$;

alter table public.notificacoes drop constraint if exists notificacoes_tipo_check;
alter table public.notificacoes add constraint notificacoes_tipo_check check (tipo in (
  'convite_enviado', 'interesse_manifestado', 'familia_selecionou', 'convite_aceito',
  'convite_recusado', 'plantao_cancelado_profissional', 'documento_aprovado',
  'documento_rejeitado', 'checkin_realizado', 'checkout_realizado',
  'presenca_excepcional_solicitada', 'presenca_excepcional_aprovada',
  'presenca_excepcional_recusada', 'presenca_excepcional_lembrete',
  'presenca_excepcional_expirada', 'plantao_iniciando', 'plantao_finalizado',
  'intercorrencia_registrada', 'pagamento_confirmado', 'avaliacao_recebida',
  'estoque_critico', 'resumo_diario', 'lembrete_recompra', 'plantao_expirado',
  'reagendamento_solicitado', 'reagendamento_aceito', 'reagendamento_recusado',
  'recorrencia_solicitada', 'recorrencia_aceita', 'recorrencia_recusada',
  'transferencia_paciente_solicitada', 'transferencia_paciente_aceita',
  'transferencia_paciente_recusada', 'transferencia_paciente_cancelada',
  'transferencia_paciente_expirada'
));

drop policy if exists midias_profissionais_proprias_select on storage.objects;
create policy midias_profissionais_proprias_select
on storage.objects for select to authenticated
using (
  bucket_id in ('fotos-perfil', 'videos-apresentacao', 'documentos-profissional')
  and (
    (storage.foldername(name))[1] = (select auth.uid())::text
    or exists (
      select 1 from public.usuarios u
      where u.id = (select auth.uid()) and u.tipo = 'admin' and u.deletado_em is null
    )
  )
);

revoke all on function public.listar_documentos_profissionais_revisao() from public, anon;
revoke all on function public.revisar_documento_profissional(uuid, varchar, text) from public, anon;
grant execute on function public.listar_documentos_profissionais_revisao() to authenticated;
grant execute on function public.revisar_documento_profissional(uuid, varchar, text) to authenticated;
