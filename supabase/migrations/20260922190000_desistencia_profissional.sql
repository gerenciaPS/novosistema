-- Permite ao profissional cancelar um compromisso futuro com auditoria, notificacao e
-- reabertura do espaco planejado, sem apagar o contrato anterior.

create table public.desistencias_profissional_plantao (
  id uuid primary key default gen_random_uuid(),
  plantao_id uuid not null references public.plantoes(id) on delete restrict,
  profissional_id uuid not null references public.usuarios(id) on delete restrict,
  familia_id uuid not null references public.usuarios(id) on delete restrict,
  motivo text not null check (char_length(trim(motivo)) between 10 and 1000),
  antecedencia_horas numeric(10,2) not null,
  criado_em timestamptz not null default now(),
  unique (plantao_id)
);

alter table public.desistencias_profissional_plantao enable row level security;
revoke all on public.desistencias_profissional_plantao from public, anon, authenticated;
grant select on public.desistencias_profissional_plantao to authenticated;
grant all on public.desistencias_profissional_plantao to service_role;

create policy desistencias_participantes_select
on public.desistencias_profissional_plantao for select to authenticated
using (
  profissional_id = (select auth.uid())
  or familia_id = (select auth.uid())
  or exists (
    select 1 from public.usuarios u
    where u.id = (select auth.uid()) and u.tipo = 'admin' and u.deletado_em is null
  )
);

alter table public.notificacoes drop constraint if exists notificacoes_tipo_check;
alter table public.notificacoes add constraint notificacoes_tipo_check check (tipo in (
  'convite_enviado', 'interesse_manifestado', 'familia_selecionou', 'convite_aceito',
  'convite_recusado', 'plantao_cancelado_profissional',
  'checkin_realizado', 'checkout_realizado',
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

create function public.desistir_meu_plantao(
  p_plantao_id uuid,
  p_motivo text
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_usuario_id uuid := auth.uid();
  v_plantao public.plantoes%rowtype;
  v_antecedencia numeric(10,2);
begin
  if v_usuario_id is null then
    raise exception 'usuario_nao_autenticado' using errcode = '42501';
  end if;
  if char_length(trim(coalesce(p_motivo, ''))) not between 10 and 1000 then
    raise exception 'motivo_desistencia_invalido' using errcode = '22023';
  end if;

  select * into v_plantao
  from public.plantoes
  where id = p_plantao_id and deletado_em is null
  for update;

  if not found or v_plantao.profissional_id is distinct from v_usuario_id then
    raise exception 'plantao_nao_encontrado' using errcode = 'P0002';
  end if;
  if v_plantao.status <> 'agendado' or v_plantao.inicio <= now() then
    raise exception 'desistencia_indisponivel' using errcode = 'P0001';
  end if;

  v_antecedencia := round(extract(epoch from (v_plantao.inicio - now())) / 3600.0, 2);

  insert into public.desistencias_profissional_plantao (
    plantao_id, profissional_id, familia_id, motivo, antecedencia_horas
  ) values (
    v_plantao.id, v_usuario_id, v_plantao.familia_id, trim(p_motivo), v_antecedencia
  );

  update public.plantoes
  set status = 'cancelado', cancelado_por = v_usuario_id
  where id = v_plantao.id;

  if v_plantao.espaco_escala_id is not null
    and not exists (
      select 1 from public.plantoes p
      where p.espaco_escala_id = v_plantao.espaco_escala_id
        and p.id <> v_plantao.id
        and p.deletado_em is null
        and p.status not in ('cancelado', 'recusado', 'expirado', 'sem_acordo')
    )
    and not exists (
      select 1 from public.coberturas_familiares_espaco c
      where c.espaco_id = v_plantao.espaco_escala_id and c.ativo
    ) then
    update public.espacos_escala
    set status = 'vago'
    where id = v_plantao.espaco_escala_id
      and status not in ('desativado', 'folga_escala');
  end if;

  insert into public.notificacoes (
    usuario_id, plantao_id, tipo, titulo, mensagem, payload
  ) values (
    v_plantao.familia_id,
    v_plantao.id,
    'plantao_cancelado_profissional',
    'Profissional desistiu do plantao',
    'O profissional informou que nao podera cumprir o plantao. Revise a cobertura e as regras contratuais.',
    jsonb_build_object(
      'profissionalId', v_usuario_id,
      'motivo', trim(p_motivo),
      'antecedenciaHoras', v_antecedencia,
      'espacoEscalaId', v_plantao.espaco_escala_id
    )
  );

  return v_plantao.id;
end;
$$;

revoke all on function public.desistir_meu_plantao(uuid, text) from public, anon;
grant execute on function public.desistir_meu_plantao(uuid, text) to authenticated, service_role;
