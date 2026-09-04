-- Modulo 05: registra o desfecho sem acordo antes de reabrir o plantao como vago.

alter table public.negociacoes_plantao
drop constraint negociacoes_plantao_status_check;

alter table public.negociacoes_plantao
add constraint negociacoes_plantao_status_check
check (status in ('proposta', 'aceita', 'recusada', 'contraproposta', 'sem_acordo'));
