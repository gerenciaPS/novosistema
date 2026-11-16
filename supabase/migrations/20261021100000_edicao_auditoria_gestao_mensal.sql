-- Completa a Fase 1 da gestão mensal: pagador seguro, edição pontual,
-- cancelamento rastreável, histórico por espaço e vínculo supervisor-casa.

alter table public.vinculos_gestor_paciente
  add column if not exists origem varchar(20) not null default 'paciente'
    check (origem in ('familia', 'paciente')),
  add column if not exists vinculo_familia_id uuid
    references public.vinculos_gestor_familia(id) on delete set null;

update public.vinculos_gestor_paciente vp
set origem = 'familia', vinculo_familia_id = vf.id
from public.vinculos_gestor_familia vf
join public.pacientes p on p.familia_id = vf.familia_id
where vp.gestor_id = vf.gestor_id
  and vp.paciente_id = p.id
  and vf.status = 'ativo'
  and vp.vinculo_familia_id is null;

create or replace function public.sincronizar_vinculo_gestor_pacientes()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.status = 'ativo' then
    insert into public.vinculos_gestor_paciente (
      gestor_id, paciente_id, estabelecido_por, status, revogado_em,
      origem, vinculo_familia_id
    )
    select new.gestor_id, p.id, new.estabelecido_por, 'ativo', null,
      'familia', new.id
    from public.pacientes p
    where p.familia_id = new.familia_id and p.deletado_em is null
    on conflict (gestor_id, paciente_id) do update set
      status = 'ativo',
      revogado_em = null,
      estabelecido_por = excluded.estabelecido_por,
      origem = case
        when vinculos_gestor_paciente.origem = 'paciente' then 'paciente'
        else 'familia'
      end,
      vinculo_familia_id = case
        when vinculos_gestor_paciente.origem = 'paciente' then null
        else excluded.vinculo_familia_id
      end;
  elsif new.status = 'revogado' then
    update public.vinculos_gestor_paciente
    set status = 'revogado', revogado_em = now()
    where vinculo_familia_id = new.id and origem = 'familia';
  end if;
  return new;
end;
$$;

drop trigger if exists vinculos_gestor_sincronizar_pacientes on public.vinculos_gestor_familia;
create trigger vinculos_gestor_sincronizar_pacientes
after insert or update of status on public.vinculos_gestor_familia
for each row execute function public.sincronizar_vinculo_gestor_pacientes();

create or replace function public.vincular_gestor_paciente_gestao(
  p_gestor_email varchar,
  p_paciente_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_gestor_id uuid;
  v_id uuid;
begin
  if not exists (
    select 1 from public.usuarios
    where id = auth.uid() and tipo = 'admin' and deletado_em is null
  ) then
    raise exception 'vinculo_gestor_invalido' using errcode = '42501';
  end if;
  select id into v_gestor_id
  from public.usuarios
  where lower(email) = lower(trim(p_gestor_email))
    and tipo = 'gestor_escala' and deletado_em is null;
  if v_gestor_id is null then
    raise exception 'gestor_escala_nao_encontrado' using errcode = 'P0002';
  end if;
  if not exists (select 1 from public.pacientes where id = p_paciente_id and deletado_em is null) then
    raise exception 'casa_nao_encontrada' using errcode = 'P0002';
  end if;

  insert into public.vinculos_gestor_paciente (
    gestor_id, paciente_id, estabelecido_por, status, revogado_em, origem,
    vinculo_familia_id
  ) values (
    v_gestor_id, p_paciente_id, auth.uid(), 'ativo', null, 'paciente', null
  ) on conflict (gestor_id, paciente_id) do update set
    estabelecido_por = excluded.estabelecido_por,
    status = 'ativo', revogado_em = null, origem = 'paciente', vinculo_familia_id = null
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.validar_pagador_condicao_gestao()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
declare
  v_familia_id uuid;
  v_pagador public.pagadores_escala%rowtype;
begin
  select familia_id into v_familia_id
  from public.plantoes where id = new.plantao_id;
  select pg.* into v_pagador
  from public.plantoes p
  join public.pagadores_escala pg on pg.id = p.pagador_escala_id
  where p.id = new.plantao_id;

  if v_pagador.id is null or v_pagador.status <> 'ativo'
    or v_pagador.tipo <> new.quem_paga
    or (v_pagador.tipo = 'familia' and v_pagador.familia_id is distinct from v_familia_id)
    or (v_pagador.tipo = 'empresa' and v_pagador.familia_id is not null) then
    raise exception 'pagador_invalido' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists condicoes_operacionais_validar_pagador
on public.condicoes_operacionais_plantao;
create trigger condicoes_operacionais_validar_pagador
before insert or update of plantao_id, quem_paga
on public.condicoes_operacionais_plantao
for each row execute function public.validar_pagador_condicao_gestao();

create or replace function public.editar_espaco_gestao_mensal(
  p_espaco_id uuid,
  p_plantao_id uuid,
  p_inicio timestamptz,
  p_fim timestamptz,
  p_valor numeric,
  p_observacoes text,
  p_motivo_codigo varchar default null,
  p_motivo_texto text default null
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_espaco public.espacos_escala%rowtype;
  v_competencia public.competencias_escala%rowtype;
  v_estado_anterior jsonb;
  v_auditoria_id uuid;
begin
  select * into v_espaco from public.espacos_escala where id = p_espaco_id for update;
  if not found or v_espaco.competencia_id is null
    or not public.usuario_pode_gerir_paciente(auth.uid(), v_espaco.paciente_id) then
    raise exception 'espaco_nao_autorizado' using errcode = '42501';
  end if;
  select * into v_competencia from public.competencias_escala
  where id = v_espaco.competencia_id;
  if p_fim <= p_inicio or extract(epoch from (p_fim - p_inicio)) / 3600 > 24
    or p_valor < 0 or length(coalesce(p_observacoes, '')) > 2000 then
    raise exception 'edicao_espaco_invalida' using errcode = 'P0001';
  end if;
  if v_competencia.status = 'publicada'
    and length(trim(coalesce(p_motivo_codigo, '') || coalesce(p_motivo_texto, ''))) < 3 then
    raise exception 'motivo_alteracao_obrigatorio' using errcode = 'P0001';
  end if;
  if p_plantao_id is not null and not exists (
    select 1 from public.plantoes
    where id = p_plantao_id and espaco_escala_id = p_espaco_id and deletado_em is null
      and status not in ('cancelado', 'recusado', 'expirado', 'sem_acordo')
  ) then
    raise exception 'plantao_nao_encontrado' using errcode = 'P0002';
  end if;
  if exists (
    select 1 from public.plantoes
    where espaco_escala_id = p_espaco_id and deletado_em is null
      and status in ('em_andamento', 'finalizado')
  ) then
    raise exception 'plantao_nao_editavel' using errcode = 'P0001';
  end if;

  v_estado_anterior := jsonb_build_object(
    'inicio', v_espaco.inicio, 'fim', v_espaco.fim,
    'valor_estimado', v_espaco.valor_estimado, 'observacao', v_espaco.observacao
  );
  update public.espacos_escala set
    inicio = p_inicio, fim = p_fim, valor_estimado = p_valor,
    observacao = coalesce(p_observacoes, '')
  where id = p_espaco_id;

  update public.plantoes set
    inicio = p_inicio,
    fim = p_fim,
    valor_bruto = p_valor,
    taxa_plataforma = round(
      p_valor * case when valor_bruto > 0 then taxa_plataforma / valor_bruto else 0 end,
      2
    ),
    valor_liquido = p_valor - round(
      p_valor * case when valor_bruto > 0 then taxa_plataforma / valor_bruto else 0 end,
      2
    )
  where espaco_escala_id = p_espaco_id and deletado_em is null
    and status not in ('cancelado', 'recusado', 'expirado', 'sem_acordo');

  update public.condicoes_operacionais_plantao co set
    observacoes = coalesce(p_observacoes, '')
  from public.plantoes p
  where p.id = co.plantao_id and p.espaco_escala_id = p_espaco_id
    and p.deletado_em is null
    and p.status not in ('cancelado', 'recusado', 'expirado', 'sem_acordo');

  select id into v_auditoria_id
  from public.escala_auditoria
  where espaco_id = p_espaco_id and ator_id = auth.uid() and acao = 'editado'
  order by criado_em desc limit 1;
  if v_auditoria_id is null then
    insert into public.escala_auditoria (
      familia_id, ator_id, acao, espaco_id, competencia_id, motivo_codigo,
      motivo_texto, campos_alterados, origem, estado_anterior, estado_novo
    ) values (
      v_espaco.familia_id, auth.uid(), 'editado', p_espaco_id,
      v_espaco.competencia_id, p_motivo_codigo, p_motivo_texto,
      '["inicio","fim","valor","observacoes"]'::jsonb, 'gestao_mensal',
      v_estado_anterior,
      jsonb_build_object('inicio', p_inicio, 'fim', p_fim,
        'valor_estimado', p_valor, 'observacao', coalesce(p_observacoes, ''))
    );
  else
    update public.escala_auditoria set
      competencia_id = v_espaco.competencia_id,
      motivo_codigo = p_motivo_codigo,
      motivo_texto = p_motivo_texto,
      campos_alterados = '["inicio","fim","valor","observacoes"]'::jsonb,
      origem = 'gestao_mensal'
    where id = v_auditoria_id;
  end if;
  return p_espaco_id;
end;
$$;

alter table public.notificacoes drop constraint if exists notificacoes_tipo_check;
alter table public.notificacoes add constraint notificacoes_tipo_check check (tipo in (
  'convite_enviado', 'interesse_manifestado', 'familia_selecionou', 'convite_aceito',
  'convite_recusado', 'plantao_cancelado_profissional', 'plantao_cancelado_gestao',
  'documento_aprovado', 'documento_rejeitado', 'checkin_realizado', 'checkout_realizado',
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

create or replace function public.cancelar_plantao_gestao_mensal(
  p_plantao_id uuid,
  p_motivo_codigo varchar,
  p_motivo_texto text
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_plantao public.plantoes%rowtype;
  v_espaco public.espacos_escala%rowtype;
  v_auditoria_id uuid;
begin
  select * into v_plantao from public.plantoes
  where id = p_plantao_id and deletado_em is null for update;
  if not found or v_plantao.espaco_escala_id is null then
    raise exception 'plantao_nao_encontrado' using errcode = 'P0002';
  end if;
  select * into v_espaco from public.espacos_escala
  where id = v_plantao.espaco_escala_id for update;
  if not public.usuario_pode_gerir_paciente(auth.uid(), v_plantao.paciente_id) then
    raise exception 'plantao_nao_autorizado' using errcode = '42501';
  end if;
  if v_plantao.status in ('em_andamento', 'finalizado', 'cancelado') then
    raise exception 'plantao_nao_cancelavel' using errcode = 'P0001';
  end if;
  if length(trim(coalesce(p_motivo_codigo, '') || coalesce(p_motivo_texto, ''))) < 6 then
    raise exception 'motivo_alteracao_obrigatorio' using errcode = 'P0001';
  end if;

  update public.plantoes set status = 'cancelado', cancelado_por = auth.uid()
  where id = p_plantao_id;
  if not exists (
    select 1 from public.plantoes p
    where p.espaco_escala_id = v_espaco.id and p.id <> p_plantao_id
      and p.deletado_em is null
      and p.status not in ('cancelado', 'recusado', 'expirado', 'sem_acordo')
  ) and not exists (
    select 1 from public.coberturas_familiares_espaco c
    where c.espaco_id = v_espaco.id and c.ativo
  ) then
    update public.espacos_escala set status = 'vago'
    where id = v_espaco.id and status not in ('desativado', 'folga_escala');
  end if;

  select id into v_auditoria_id
  from public.escala_auditoria
  where plantao_id = p_plantao_id and ator_id = auth.uid() and acao = 'editado'
  order by criado_em desc limit 1;
  update public.escala_auditoria set
    acao = 'cancelado', espaco_id = v_espaco.id,
    competencia_id = v_espaco.competencia_id,
    motivo_codigo = p_motivo_codigo, motivo_texto = trim(p_motivo_texto),
    campos_alterados = '["status"]'::jsonb, origem = 'gestao_mensal'
  where id = v_auditoria_id;

  if v_plantao.profissional_id is not null then
    insert into public.notificacoes (
      usuario_id, plantao_id, tipo, titulo, mensagem, payload
    ) values (
      v_plantao.profissional_id, v_plantao.id, 'plantao_cancelado_gestao',
      'Plantão cancelado pela gestão de escala',
      'A gestão cancelou este plantão. Consulte os detalhes e as condições aplicáveis.',
      jsonb_build_object('motivo', trim(p_motivo_texto),
        'espacoEscalaId', v_espaco.id)
    );
  end if;
  return p_plantao_id;
end;
$$;

create or replace function public.listar_historico_espaco_gestao(p_espaco_id uuid)
returns table (
  id uuid, acao varchar, ator_email varchar, motivo_codigo varchar,
  motivo_texto text, campos_alterados jsonb, estado_anterior jsonb,
  estado_novo jsonb, criado_em timestamptz
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select a.id, a.acao, u.email, a.motivo_codigo, a.motivo_texto,
    a.campos_alterados, a.estado_anterior, a.estado_novo, a.criado_em
  from public.escala_auditoria a
  join public.espacos_escala e on e.id = p_espaco_id
  left join public.usuarios u on u.id = a.ator_id
  where a.espaco_id = p_espaco_id
    and public.usuario_pode_gerir_paciente(auth.uid(), e.paciente_id)
  order by a.criado_em desc;
$$;

-- O aplicativo só pode acrescentar auditoria por meio de funções controladas.
revoke update, delete on public.escala_auditoria from service_role;

revoke all on function public.vincular_gestor_paciente_gestao(varchar, uuid),
  public.editar_espaco_gestao_mensal(uuid,uuid,timestamptz,timestamptz,numeric,text,varchar,text),
  public.cancelar_plantao_gestao_mensal(uuid,varchar,text),
  public.listar_historico_espaco_gestao(uuid)
from public, anon;

grant execute on function public.vincular_gestor_paciente_gestao(varchar, uuid),
  public.editar_espaco_gestao_mensal(uuid,uuid,timestamptz,timestamptz,numeric,text,varchar,text),
  public.cancelar_plantao_gestao_mensal(uuid,varchar,text),
  public.listar_historico_espaco_gestao(uuid)
to authenticated;
