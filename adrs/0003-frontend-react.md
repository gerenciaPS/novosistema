# ADR 0003 — Usar React no frontend

> Status: aprovado
> Data: 2026-07-09

## Contexto

O sistema precisa de uma interface web responsiva, mobile-first, com PWA, formulários complexos e bom ecossistema de testes.

## Decisão

Usar React + Vite + TypeScript, com React Query para dados de servidor e Zustand apenas para estado local de UI.

## Consequências

- Desenvolvimento rápido e familiar.
- Dados críticos não ficam em `localStorage`.
- React Query cuida de cache/invalidação.
- Zustand não pode decidir regra de negócio.

