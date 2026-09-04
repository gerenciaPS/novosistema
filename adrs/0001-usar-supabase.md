# ADR 0001 — Usar Supabase

> Status: aprovado
> Data: 2026-07-09

## Contexto

O sistema precisa de PostgreSQL gerenciado, autenticação, storage privado, RLS e baixo atrito para MVP.

## Decisão

Usar Supabase para PostgreSQL, Auth, Storage e RLS.

O **Supabase Auth e a unica autoridade de identidade**. O backend recebe credenciais, chama o
Supabase Auth e valida cada access token com `auth.getUser`. Nao existem senha, hash de senha,
JWT proprio ou tabela de tokens duplicados na aplicacao.

## Consequências

- Ganha velocidade de implementação.
- RLS vira camada adicional de segurança.
- Existe vendor lock-in parcial.
- O backend continua sendo a fonte oficial de regra de negócio.
- Access token permanece apenas em memoria no frontend; refresh token fica em cookie HttpOnly e
  passa pelo backend.
