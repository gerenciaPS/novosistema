# 05 — Padrões de código

> Convenções obrigatórias para todo código do projeto. Padronização é o que permite a uma LLM diferente entrar na próxima sessão e produzir código consistente sem reinventar.

---

## 1. Idioma

- **Domínio em português**: tabelas, colunas, rotas, entidades, services, controllers, componentes que representam conceitos do negócio.
- **Infra em inglês**: nomes universais (`createdAt`, `updatedAt`, `isActive`, `httpClient`, `requestId`, `accessToken`).
- **Comentários e documentação**: português.

Exemplo:

```typescript
// ✅ correto
interface Paciente {
  id: string;
  nomeCompleto: string;
  dataNascimento: Date;
  familiaId: string;
  createdAt: Date;     // convenção universal em inglês
  updatedAt: Date;
}

// ❌ errado (mistura sem critério)
interface Patient {
  id: string;
  full_name: string;  // snake_case em código TS
  birthDate: Date;
  familia_id: string; // mistura caso e idioma
}
```

---

## 2. Nomenclatura

| Contexto | Padrão | Exemplo |
|---|---|---|
| Tabela | `snake_case`, plural, PT | `pacientes`, `plantoes`, `prontuarios_tipo3` |
| Coluna | `snake_case`, PT | `nome_completo`, `data_nascimento`, `familia_id` |
| Foreign key | `<entidade_singular>_id` | `familia_id`, `paciente_id` |
| Timestamp padrão | `criado_em`, `atualizado_em` | (mas em TS expostos como `createdAt`, `updatedAt` via mapeamento) |
| Rota REST | `kebab-case`, plural, PT | `POST /api/v1/plantoes`, `GET /api/v1/pacientes/:id` |
| Type / Interface TS | `PascalCase`, PT | `Paciente`, `Plantao`, `CriarPlantaoInput` |
| Função / variável TS | `camelCase`, PT domínio + EN infra | `criarPlantao`, `validarOwnership`, `httpClient` |
| Arquivo TS | `kebab-case` | `criar-plantao.service.ts`, `plantao.controller.ts` |
| Componente React (arquivo) | `PascalCase.tsx` | `CardPlantao.tsx`, `FormCadastroPaciente.tsx` |
| Hook React | `useCamelCase` | `usePlantoes`, `useCriarPlantao` |
| Constante exportada | `SCREAMING_SNAKE_CASE` | `TAXA_PLATAFORMA`, `RAIO_CHECKIN_METROS` |

Todo repository deve mapear explicitamente campos do banco (`criado_em`, `profissional_id`) para DTOs usados na aplicação (`createdAt`, `profissionalId`). Esse mapeamento não deve ficar espalhado no frontend.

---

## 3. Estrutura de pastas (detalhada)

### Backend (`apps/backend/src/`)

```
src/
├── config/
│   ├── env.ts                 Validação Zod de env vars
│   ├── supabase.ts            Cliente Supabase (user + admin)
│   ├── redis.ts               Cliente Redis
│   └── logger.ts              Winston/Pino configurado
├── database/
│   ├── migrations/            *.sql ordenados por timestamp
│   ├── types.ts               Tipos gerados (gitignore? não — commitado!)
│   └── migrate.ts             CLI de migrations
├── shared/
│   ├── errors/                Classes de erro (AppError, ValidationError, etc.)
│   ├── middlewares/           Middlewares globais
│   │   ├── error-handler.ts
│   │   ├── request-logger.ts
│   │   ├── auth.ts
│   │   ├── rate-limit.ts
│   │   └── validate-request.ts
│   ├── utils/
│   │   ├── sanitize-log.ts
│   │   ├── hmac.ts
│   │   └── date.ts
│   └── types/
│       └── express.d.ts       Augment do Request
├── modules/
│   ├── auth/
│   │   ├── auth.routes.ts
│   │   ├── auth.controller.ts
│   │   ├── auth.service.ts
│   │   ├── auth.repository.ts
│   │   ├── auth.schema.ts     re-export de @shared
│   │   └── __tests__/
│   ├── usuarios/
│   ├── pacientes/
│   ├── plantoes/
│   ├── prontuarios/
│   ├── avaliacoes/
│   ├── materiais/
│   ├── pagamentos/
│   ├── notificacoes/
│   └── financeiro/
├── jobs/                       Crons (recálculo de score, alertas estoque)
├── tests/
│   ├── setup.ts                Setup global (Supabase test client)
│   ├── fixtures/               Dados de teste
│   └── e2e/                    Opcional, geralmente nos módulos
└── index.ts                    Bootstrap (Express + middlewares)
```

### Frontend (`apps/frontend/src/`)

```
src/
├── lib/
│   ├── api.ts                  axios instance + interceptors
│   ├── query-client.ts         React Query config
│   ├── supabase.ts             Cliente Supabase (browser, anon key)
│   └── auth-store.ts           Zustand: accessToken em memória
├── components/
│   ├── ui/                     Wrappers de shadcn (Button, Input, Card)
│   ├── layout/                 Header, Sidebar, Footer
│   └── feedback/               Toast, ErrorBoundary, Spinner
├── modules/
│   ├── auth/
│   │   ├── api/
│   │   ├── hooks/
│   │   ├── components/
│   │   ├── pages/              LoginPage, RegisterPage, etc.
│   │   └── __tests__/
│   ├── perfil/
│   ├── pacientes/
│   ├── busca/
│   ├── plantoes/
│   ├── checkin/
│   ├── prontuario/
│   ├── avaliacoes/
│   ├── materiais/
│   ├── pagamentos/
│   ├── notificacoes/
│   └── financeiro/
├── routes/
│   └── index.tsx               Definição de rotas (React Router)
├── styles/
│   └── globals.css             Tailwind + design tokens
└── main.tsx
```

### Shared (`packages/shared/src/`)

```
src/
├── schemas/                    Schemas Zod (validação + tipos)
│   ├── usuario.ts
│   ├── paciente.ts
│   ├── plantao.ts
│   └── ...
├── tokens/                     Design tokens
│   ├── colors.ts
│   ├── typography.ts
│   └── spacing.ts
├── constants/
│   ├── business.ts             TAXA_PLATAFORMA, RAIO_CHECKIN_METROS, etc.
│   ├── error-codes.ts
│   └── feature-flags.ts
└── index.ts
```

---

## 4. Convenções de código

### Imports

Ordem:
1. Bibliotecas externas (`react`, `express`, `zod`).
2. Aliases internos (`@modules/...`, `@shared/...`).
3. Caminhos relativos.
4. Tipos (`import type ...`).

```typescript
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';

import { api } from '@/lib/api';
import { PlantaoSchema } from '@shared/schemas/plantao';

import { CardPlantao } from './CardPlantao';

import type { Plantao } from '@shared/schemas/plantao';
```

### Funções

- **Funções puras** sempre que possível (sem side effects).
- **Arrow functions** para componentes, hooks e callbacks; `function` declaration para top-level de service.
- **Early return** preferido a `else` aninhado.

```typescript
// ✅
export async function criarPlantao(input: CriarPlantaoInput): Promise<Plantao> {
  if (input.duracaoHoras > 24) {
    throw new AppError('PLANTAO_DURACAO_INVALIDA', 'Duração máxima 24h');
  }

  const plantao = await plantaoRepository.inserir(input);
  await notificacaoService.enviarConviteProfissionais(plantao);
  return plantao;
}
```

### Erros

- Classe base `AppError` com `code`, `message`, `statusCode`, `details`.
- Códigos em `@shared/constants/error-codes.ts`, em SCREAMING_SNAKE_CASE.
- Nunca expor stack trace em response de produção.

### Comentários

- **Por padrão, não comente.** Bom nome > comentário.
- Comente apenas o **porquê** quando não óbvio.
- Sem comentários de "o que faz" (`// incrementa contador`).
- Sem comentários de tarefa (`// TODO: ajustar quando X`) sem ticket associado.

---

## 5. ESLint + Prettier

`.eslintrc.json` (resumo):
```json
{
  "extends": ["eslint:recommended", "plugin:@typescript-eslint/recommended", "plugin:react/recommended"],
  "rules": {
    "max-lines": ["error", { "max": 300, "skipBlankLines": true, "skipComments": true }],
    "max-lines-per-function": ["error", { "max": 80 }],
    "complexity": ["error", 10],
    "@typescript-eslint/no-explicit-any": "error",
    "@typescript-eslint/no-unused-vars": ["error", { "argsIgnorePattern": "^_" }],
    "no-console": ["error", { "allow": ["warn", "error"] }],
    "import/order": ["error", { "newlines-between": "always" }]
  }
}
```

`.prettierrc`:
```json
{
  "semi": true,
  "singleQuote": true,
  "trailingComma": "all",
  "printWidth": 100,
  "tabWidth": 2
}
```

---

## 6. Git

### Branches
- `main`: produção.
- `develop`: integração.
- `feat/<modulo>-<descricao-curta>`: features.
- `fix/<modulo>-<descricao-curta>`: bugs.
- `chore/<descricao>`: tarefas de manutenção.

### Conventional Commits

```
feat(plantao): adicionar negociação com até 3 rodadas
fix(auth): corrigir mismatch userId vs id em JWT
chore(deps): atualizar Vitest para 1.5.0
docs(modulos): atualizar doc do módulo de pacientes
test(plantao): adicionar testes de borda da duração
refactor(auth): extrair sanitizeForLog para shared
```

### Pull Request

Template em `.github/pull_request_template.md`:

```markdown
## Descrição
<o que mudou e por quê>

## Tipo
- [ ] feat
- [ ] fix
- [ ] chore
- [ ] docs
- [ ] test
- [ ] refactor

## Checklist
- [ ] Migrations com RLS habilitada no mesmo arquivo
- [ ] Tipos TS regenerados (`pnpm types:generate`)
- [ ] Validação Zod em entrada/saída de rotas novas
- [ ] Ownership validado em queries
- [ ] Sem segredos em logs
- [ ] Testes adicionados
- [ ] Lint passa
- [ ] Supabase Advisor sem warnings novos
- [ ] Doc do módulo atualizada
- [ ] Validação manual descrita

## Como testar
<passos numerados>
```

---

## 7. Tipagem

- `strict: true` em todos os `tsconfig.json`.
- `noUncheckedIndexedAccess: true`.
- Nunca `any` sem justificativa em comentário (preferir `unknown` + narrowing).
- Tipos do banco: gerados, **não escrever à mão**.
- DTOs entre camadas: tipos próprios, derivados ou compostos a partir dos schemas Zod.
- Booleanos em TypeScript devem começar preferencialmente com `is`, `has`, `can` ou `deve`, quando fizer sentido: `isActive`, `hasProntuario`, `canCheckIn`, `deveExibirAlerta`.
- Datas devem ser armazenadas em UTC no banco e exibidas no timezone do usuário. Toda comparação de janela de check-in/check-out deve ocorrer no backend.

---

## 8. Constantes e mágica

Nada de "valor mágico" no código:

```typescript
// ❌
if (duracaoHoras > 24) { ... }

// ✅
import { DURACAO_MAX_PLANTAO_HORAS } from '@shared/constants/business';
if (duracaoHoras > DURACAO_MAX_PLANTAO_HORAS) { ... }
```

---

## 9. Code review checklist

Para a pessoa (ou LLM) revisora:

- [ ] Nomes claros e em português onde aplica?
- [ ] Camadas respeitadas (rota → controller → service → repository)?
- [ ] Validação Zod presente?
- [ ] Ownership validado?
- [ ] RLS configurada?
- [ ] Testes cobrem fluxo feliz **e** ao menos 2 cenários de erro?
- [ ] Sem `console.log`, sem `any`, sem código comentado?
- [ ] Logs sanitizados?
- [ ] Regras críticas validadas no backend, mesmo quando o frontend valida para UX?
- [ ] Doc do módulo atualizada?
- [ ] PR menor que 500 linhas alteradas (idealmente)?
- [ ] Componentes acima de 300 linhas têm justificativa explícita no PR?

---

## 10. Regras específicas do domínio Quero Cuidar

### Status oficiais do plantão

Status de domínio devem ser constantes/enums em português sem acento e em `snake_case`:

```typescript
export const STATUS_PLANTAO = {
  VAGO: 'vago',
  CONVITE_ENVIADO: 'convite_enviado',
  INTERESSE_MANIFESTADO: 'interesse_manifestado',
  EM_NEGOCIACAO: 'em_negociacao',
  AGENDADO: 'agendado',
  EM_ANDAMENTO: 'em_andamento',
  FINALIZADO: 'finalizado',
  CANCELADO: 'cancelado',
  RECUSADO: 'recusado',
  EXPIRADO: 'expirado',
  SEM_ACORDO: 'sem_acordo',
} as const;
```

Não misturar formas como `pendenteAceite`, `conviteEnviado`, `Convite_Enviado` e `convite_enviado`.

### Regras críticas sempre no backend

Frontend pode validar para melhorar a experiência do usuário, mas toda regra obrigatória deve ser validada novamente no backend, especialmente:

- status e transições de plantão;
- disponibilidade e conflito de agenda;
- valores e negociação;
- janela de check-in/check-out;
- prontuário ativo/finalizado;
- permissões e ownership.

### Fluxos críticos que exigem teste

Todo módulo que tocar nestes fluxos deve incluir testes específicos:

- cadastro;
- criação de paciente;
- busca;
- criação de plantão;
- manifestação de interesse;
- escolha pela família;
- check-in;
- prontuário;
- check-out.

---

Versão: 1.1 | Última atualização: 2026-07-09
