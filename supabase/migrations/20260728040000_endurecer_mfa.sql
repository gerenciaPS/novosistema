-- Modulo 01: estado e codigos MFA sob JWT; comando admin isolado para recuperacao.

create or replace function public.definir_meu_status_mfa(p_ativo boolean)
returns void
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then
    raise exception 'sessao_ausente' using errcode = '42501';
  end if;
  update public.usuarios set mfa_ativo = p_ativo where id = auth.uid();
end;
$$;

create or replace function public.substituir_meus_codigos_mfa(p_hashes text[])
returns void
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_usuario_id uuid := auth.uid(); v_hash text;
begin
  if v_usuario_id is null
    or coalesce(current_setting('request.jwt.claims', true)::jsonb ->> 'aal', '') <> 'aal2'
  then
    raise exception 'aal2_obrigatorio' using errcode = '42501';
  end if;
  if coalesce(array_length(p_hashes, 1), 0) <> 10
    or (select count(distinct item) from unnest(p_hashes) item) <> 10
  then
    raise exception 'codigos_mfa_invalidos' using errcode = '22023';
  end if;
  foreach v_hash in array p_hashes loop
    if v_hash !~ '^[0-9a-f]{64}$' then
      raise exception 'hash_mfa_invalido' using errcode = '22023';
    end if;
  end loop;
  delete from public.mfa_recovery_codes where usuario_id = v_usuario_id;
  insert into public.mfa_recovery_codes (usuario_id, code_hash)
  select v_usuario_id, item from unnest(p_hashes) item;
end;
$$;

create or replace function public.consumir_meu_codigo_recuperacao_mfa(p_hash text)
returns boolean
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_id uuid;
begin
  if auth.uid() is null or p_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'codigo_mfa_invalido' using errcode = '42501';
  end if;
  update public.mfa_recovery_codes set usado_em = now()
  where usuario_id = auth.uid() and code_hash = p_hash and usado_em is null
  returning id into v_id;
  return v_id is not null;
end;
$$;

create or replace function public.finalizar_recuperacao_mfa(p_usuario_id uuid)
returns void
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  update public.usuarios set mfa_ativo = false where id = p_usuario_id;
  if not found then raise exception 'usuario_nao_encontrado' using errcode = 'P0002'; end if;
  delete from public.mfa_recovery_codes where usuario_id = p_usuario_id;
end;
$$;

revoke all on function public.definir_meu_status_mfa(boolean) from public, anon;
revoke all on function public.substituir_meus_codigos_mfa(text[]) from public, anon;
revoke all on function public.consumir_meu_codigo_recuperacao_mfa(text) from public, anon;
revoke all on function public.finalizar_recuperacao_mfa(uuid)
  from public, anon, authenticated;

grant execute on function public.definir_meu_status_mfa(boolean) to authenticated;
grant execute on function public.substituir_meus_codigos_mfa(text[]) to authenticated;
grant execute on function public.consumir_meu_codigo_recuperacao_mfa(text) to authenticated;
grant execute on function public.finalizar_recuperacao_mfa(uuid) to service_role;
