-- Verificacao somente de leitura, apos todas as migrations, em banco isolado.
do $$
begin
  if exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prosecdef
      and has_function_privilege('anon', p.oid, 'EXECUTE')
      and p.oid not in (
        'public.acessar_prontuario_externo(text,text)'::regprocedure,
        'public.registrar_orientacao_externa(text,text,uuid,text)'::regprocedure
      )
  ) then
    raise exception 'RPC privilegiado inesperado acessivel por anon';
  end if;
  if exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prosecdef
      and p.prorettype = 'pg_catalog.trigger'::regtype
      and has_function_privilege('authenticated', p.oid, 'EXECUTE')
  ) then
    raise exception 'Funcao de trigger exposta como RPC autenticado';
  end if;
  if not has_function_privilege('authenticated',
    'public.atualizar_espaco_escala(uuid,character varying,text)', 'EXECUTE') then
    raise exception 'Acesso autenticado ao calendario foi removido';
  end if;
  if not has_function_privilege('anon',
    'public.acessar_prontuario_externo(text,text)', 'EXECUTE')
    or not has_function_privilege('anon',
    'public.registrar_orientacao_externa(text,text,uuid,text)', 'EXECUTE') then
    raise exception 'Fluxo externo protegido por token e senha foi alterado';
  end if;
  if not has_function_privilege('service_role',
    'public.reservar_repasses_asaas(integer)', 'EXECUTE') then
    raise exception 'Acesso do worker foi alterado';
  end if;
end;
$$;
