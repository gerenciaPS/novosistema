# ADR 0004 — Usar monorepo

> Status: aprovado
> Data: 2026-07-09

## Contexto

Backend, frontend e pacote compartilhado precisam evoluir juntos, com schemas Zod, tipos e constantes em uma fonte comum.

## Decisão

Usar monorepo com `apps/backend`, `apps/frontend` e `packages/shared`.

## Consequências

- Contratos de API ficam compartilhados.
- CI roda lint, test, build e type-check de forma coordenada.
- A documentação do módulo deve ser atualizada junto com cada entrega.

