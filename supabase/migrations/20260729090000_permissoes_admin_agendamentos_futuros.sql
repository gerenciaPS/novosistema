-- Permite suporte, workers e rotinas de limpeza com service_role sem ampliar o acesso dos usuários.

grant all on public.solicitacoes_reagendamento_plantao to service_role;
grant all on public.series_plantoes to service_role;
