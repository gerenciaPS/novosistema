-- O gatilho de exclusividade de plantões consulta os espaços ao gravar em plantoes.
-- O backend usa service_role e precisa apenas de leitura direta para essa validação.
grant select on table public.espacos_escala to service_role;
