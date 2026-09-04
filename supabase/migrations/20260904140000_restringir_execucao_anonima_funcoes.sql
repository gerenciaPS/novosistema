-- O Supabase hospedado pode conceder EXECUTE diretamente a anon por default.
-- Revogar apenas PUBLIC nao remove esse grant. Preserva os acessos autenticados
-- existentes e os dois RPCs externos que exigem token, senha e prazo valido.
do $$
declare
  f record;
begin
  for f in
    select p.oid,
      format('%I.%I(%s)', n.nspname, p.proname,
        pg_get_function_identity_arguments(p.oid)) as assinatura,
      p.prorettype = 'pg_catalog.trigger'::regtype as eh_trigger,
      has_function_privilege('authenticated', p.oid, 'EXECUTE') as autenticado,
      has_function_privilege('service_role', p.oid, 'EXECUTE') as servico
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prosecdef and p.prokind = 'f'
      and p.oid not in (
        'public.acessar_prontuario_externo(text,text)'::regprocedure,
        'public.registrar_orientacao_externa(text,text,uuid,text)'::regprocedure
      )
  loop
    execute format('revoke execute on function %s from public, anon', f.assinatura);
    if f.eh_trigger then
      -- Triggers nao sao RPCs; a execucao automatica pelo PostgreSQL e preservada.
      execute format('revoke execute on function %s from authenticated', f.assinatura);
    elsif f.autenticado then
      execute format('grant execute on function %s to authenticated', f.assinatura);
    end if;
    if f.servico then
      execute format('grant execute on function %s to service_role', f.assinatura);
    end if;
  end loop;
end;
$$;
