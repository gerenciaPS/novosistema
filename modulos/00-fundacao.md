# Módulo 00 — Fundação

> Status: 🟢 Pronto
> Última atualização: 2026-07-27

---

## Alterações desde a última versão

- Criado monorepo com `apps/backend`, `apps/frontend` e `packages/shared`.
- Criada API Express com health check.
- Criado frontend React/Vite com tema claro/escuro.
- Criado pacote compartilhado com constantes, tokens e schemas Zod.
- Configurados TypeScript strict, ESLint, Prettier, Vitest e build.
- Adicionados Husky e lint-staged para validar arquivos alterados antes do commit.
- Adicionado workflow de CI para lint, tipos, testes e build no GitHub Actions.
- Registrada a configuração do shadcn/ui em `apps/frontend/components.json`.
- Fixada a Supabase CLI como dependência de desenvolvimento e criado `pnpm smoke:local`.

---

## 1. Objetivo

Criar a base técnica segura e modular para que os próximos módulos sejam desenvolvidos sem improviso: backend, frontend, shared, scripts, testes e validação visual inicial.

---

## 2. Regras de negócio aplicáveis

- Backend e banco serão a fonte oficial da verdade.
- Frontend usa React Query para dados de servidor e Zustand apenas para UI.
- Logs devem ser sanitizados.
- Toda nova feature deve vir com teste.
- Tema claro e escuro devem existir desde o início.

---

## 3. Estrutura criada

```text
apps/
  backend/
    src/
      app.ts
      index.ts
      config/
      shared/
      modules/health/
  frontend/
    src/
      components/
      lib/
      routes/
      styles/
packages/
  shared/
    src/
      constants/
      schemas/
      tokens/
```

---

## 4. Endpoints REST

### `GET /api/v1/health`

Retorna o status básico da API.

Resposta esperada:

```json
{
  "data": {
    "status": "ok",
    "service": "quero-cuidar-backend",
    "version": "0.1.0",
    "timestamp": "2026-07-13T17:08:06.814Z",
    "environment": "development"
  }
}
```

---

## 5. Arquivos criados/alterados

### Raiz

- `package.json`
- `pnpm-workspace.yaml`
- `tsconfig.base.json`
- `eslint.config.js`
- `.prettierrc`
- `.prettierignore`
- `.gitignore`
- `.husky/pre-commit`
- `.github/workflows/quality.yml`
- `scripts/smoke-local.mjs`

### Backend

- `apps/backend/package.json`
- `apps/backend/src/app.ts`
- `apps/backend/src/index.ts`
- `apps/backend/src/config/env.ts`
- `apps/backend/src/config/logger.ts`
- `apps/backend/src/config/supabase.ts`
- `apps/backend/src/modules/health/health.routes.ts`

### Frontend

- `apps/frontend/package.json`
- `apps/frontend/components.json`
- `apps/frontend/src/main.tsx`
- `apps/frontend/src/routes/HomePage.tsx`
- `apps/frontend/src/components/layout/AppShell.tsx`
- `apps/frontend/src/components/layout/ThemeToggle.tsx`
- `apps/frontend/src/styles/globals.css`

### Shared

- `packages/shared/package.json`
- `packages/shared/src/constants/business.ts`
- `packages/shared/src/constants/feature-flags.ts`
- `packages/shared/src/schemas/health.ts`
- `packages/shared/src/schemas/plantao.ts`
- `packages/shared/src/tokens/`

---

## 6. Telas e componentes do frontend

| Rota | Página | Componentes principais |
|---|---|---|
| `/` | `HomePage` | `AppShell`, `ThemeToggle`, `Button` |

---

## 7. Casos de uso end-to-end

### Caso 1: Validar fundação no navegador

**Quem**: pessoa dona do produto.
**Pré-condição**: backend e frontend rodando.

Passos:

1. Abrir `http://localhost:5173`.
2. Ver a tela "Fundação do sistema".
3. Alternar tema claro/escuro.
4. Conferir o bloco "Health check do backend".

Resultado esperado: a tela mostra `quero-cuidar-backend` com status `ok`.

---

## 8. Testes implementados

### Backend

- `apps/backend/src/modules/health/__tests__/health.routes.test.ts`

### Frontend

- `apps/frontend/src/routes/HomePage.test.tsx`

---

## 9. Comandos validados

```bash
pnpm typecheck
pnpm test
pnpm lint
pnpm build
```

Todos passaram.

---

## 10. Como validar manualmente

1. Rode o backend:
   ```bash
   pnpm --filter backend dev
   ```
2. Rode o frontend:
   ```bash
   pnpm --filter frontend dev
   ```
3. Abra `http://localhost:5173`.
4. Clique nos botões de tema.
5. Confirme que o health check aparece como `ok`.

---

## 11. Pendências e limitações conhecidas

- [x] Autenticação oficial definida como Supabase Auth validado pelo backend.
- [x] Primeira migration real implementada no Módulo 1.
- [x] Workflow de CI preparado para execução assim que o projeto for publicado em um repositório GitHub.
- [ ] Publicar o diretório em um repositório Git para que o workflow de CI seja executado remotamente.

---

## 12. Links úteis

- [Arquitetura](../03-arquitetura.md)
- [Padrões de código](../05-padroes-de-codigo.md)
- [Design system](../06-design-system.md)
- [Segurança](../07-seguranca.md)
- [Roadmap modular](../10-roadmap-modular.md)

---

Versão: 1.1 | Última atualização: 2026-07-27
