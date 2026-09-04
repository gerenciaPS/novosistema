-- Codigos de recuperacao MFA: apenas hashes ficam persistidos.

create table public.mfa_recovery_codes (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references auth.users(id) on delete cascade,
  code_hash char(64) not null,
  usado_em timestamptz,
  criado_em timestamptz not null default now(),
  unique (usuario_id, code_hash)
);

comment on table public.mfa_recovery_codes is
  'Hashes HMAC dos codigos de recuperacao MFA; nunca armazena o codigo legivel';

create index mfa_recovery_codes_disponiveis_idx
on public.mfa_recovery_codes (usuario_id)
where usado_em is null;

alter table public.mfa_recovery_codes enable row level security;

revoke all on table public.mfa_recovery_codes from public, anon, authenticated;
grant select, insert, update, delete on table public.mfa_recovery_codes to service_role;
