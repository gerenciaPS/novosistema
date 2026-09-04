-- Modulo 10: resposta publica, unica e imutavel do profissional avaliado.

alter table public.avaliacoes
  add column resposta_profissional text
    check (
      resposta_profissional is null
      or char_length(resposta_profissional) between 2 and 1000
    ),
  add column respondida_em timestamptz,
  add constraint avaliacoes_resposta_consistente check (
    (resposta_profissional is null and respondida_em is null)
    or (resposta_profissional is not null and respondida_em is not null)
  );

create or replace function public.responder_avaliacao_publica(
  p_avaliacao_id uuid,
  p_resposta text
)
returns timestamptz
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_usuario_id uuid := auth.uid();
  v_avaliacao public.avaliacoes%rowtype;
  v_agora timestamptz := now();
  v_resposta text := btrim(p_resposta);
begin
  if v_usuario_id is null then
    raise exception 'autenticacao obrigatoria' using errcode = '42501';
  end if;
  if char_length(v_resposta) < 2 or char_length(v_resposta) > 1000 then
    raise exception 'resposta invalida' using errcode = '22023';
  end if;

  select * into v_avaliacao
  from public.avaliacoes
  where id = p_avaliacao_id
  for update;
  if not found
    or v_avaliacao.avaliado_id <> v_usuario_id
    or v_avaliacao.tipo <> 'familia_para_profissional'
    or v_avaliacao.comentario_publico is null then
    raise exception 'avaliacao indisponivel para resposta' using errcode = '42501';
  end if;
  if v_avaliacao.resposta_profissional is not null then
    raise exception 'resposta ja registrada' using errcode = 'P0001';
  end if;

  update public.avaliacoes
  set resposta_profissional = v_resposta, respondida_em = v_agora
  where id = p_avaliacao_id;
  return v_agora;
end;
$$;

drop function public.listar_avaliacoes_publicas(uuid, integer);
create function public.listar_avaliacoes_publicas(
  p_profissional_id uuid,
  p_limite integer default 20
)
returns table (
  id uuid,
  nota numeric,
  comentario_publico text,
  resposta_profissional text,
  respondida_em timestamptz,
  criado_em timestamptz
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select a.id, a.nota, a.comentario_publico, a.resposta_profissional,
    a.respondida_em, a.criado_em
  from public.avaliacoes a
  where a.avaliado_id = p_profissional_id
    and a.tipo = 'familia_para_profissional'
    and a.comentario_publico is not null
  order by a.criado_em desc
  limit least(greatest(p_limite, 1), 50);
$$;

drop function public.listar_avaliacoes_recebidas();
create function public.listar_avaliacoes_recebidas()
returns table (
  id uuid,
  plantao_id uuid,
  tipo varchar,
  nota numeric,
  comentario_publico text,
  comentario_privado text,
  resposta_profissional text,
  respondida_em timestamptz,
  criado_em timestamptz
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select a.id, a.plantao_id, a.tipo, a.nota, a.comentario_publico,
    a.comentario_privado, a.resposta_profissional, a.respondida_em, a.criado_em
  from public.avaliacoes a
  where a.avaliado_id = auth.uid()
  order by a.criado_em desc
  limit 100;
$$;

revoke all on function public.responder_avaliacao_publica(uuid, text) from public, anon;
revoke all on function public.listar_avaliacoes_publicas(uuid, integer) from public, anon;
revoke all on function public.listar_avaliacoes_recebidas() from public, anon;
grant execute on function public.responder_avaliacao_publica(uuid, text) to authenticated;
grant execute on function public.listar_avaliacoes_publicas(uuid, integer) to authenticated;
grant execute on function public.listar_avaliacoes_recebidas() to authenticated;
