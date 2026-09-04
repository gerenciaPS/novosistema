# 03 — Arquitetura

> Stack escolhida, organização em camadas, monorepo, decisões arquiteturais.

---

## 1. Visão de alto nível

```
┌─────────────────────────────────────────────────────────────┐
│  Cliente (Browser)                                           │
│  React + Vite + TypeScript + Tailwind + shadcn/ui            │
│  React Query (cache servidor) + Zustand (UI state)           │
└──────────────┬──────────────────────────────────────────────┘
               │ HTTPS (cookies HttpOnly + Bearer access)
               ▼
┌─────────────────────────────────────────────────────────────┐
│  API (Node.js + Express + TypeScript)                        │
│  ┌──────────────────────────────────────────────────────┐    │
│  │ middlewares: helmet, cors, rate-limit, logger        │    │
│  │ auth: sessão Supabase validada pelo backend ou JWT    │    │
│  │ rotas → controllers → services → repositories        │    │
│  └──────────────────────────────────────────────────────┘    │
└──────┬──────────────┬───────────────┬───────────────────────┘
       │              │               │
       ▼              ▼               ▼
┌──────────────┐ ┌──────────┐  ┌────────────────────┐
│  Supabase    │ │  Redis   │  │  Serviços externos │
│  - Postgres  │ │  - cache │  │  - Asaas (pagto)   │
│  - Auth      │ │  - rate  │  │  - Resend (email)  │
│  - Storage   │ │    limit │  │  - Maps (geo)      │
└──────────────┘ └──────────┘  └────────────────────┘
```

---

## 2. Monorepo (pnpm workspaces)

```
quero-cuidar/
├── apps/
│   ├── backend/       Express + Supabase
│   └── frontend/      React + Vite
├── packages/
│   └── shared/        Tipos Zod, design tokens, constantes
├── docs/
│   └── novosistema/
├── pnpm-workspace.yaml
└── package.json
```

**Razão:** compartilhar schemas Zod e tipos TypeScript entre back e front (uma única fonte de verdade para o contrato da API), sem duplicar código. `packages/shared` exporta:

- Schemas Zod das entidades (`PacienteSchema`, `PlantaoSchema`, etc.).
- Tipos derivados (`type Paciente = z.infer<typeof PacienteSchema>`).
- Constantes (`TAXA_PLATAFORMA = 0.15`, `RAIO_CHECKIN_METROS = 100`).
- Design tokens (cores, espaçamentos, breakpoints).

---

## 3. Backend — camadas

Cada módulo em `apps/backend/src/modules/<nome>/` segue:

```
modules/plantoes/
├── plantao.routes.ts          Mapeia HTTP → controller
├── plantao.controller.ts      Recebe req, valida, chama service, responde
├── plantao.service.ts         Regra de negócio pura (testável sem HTTP)
├── plantao.repository.ts      Acesso ao Supabase
├── plantao.schema.ts          Re-exporta schemas Zod de @shared
├── plantao.types.ts           Tipos locais (DTOs internos)
└── __tests__/
    ├── plantao.service.test.ts        unit
    └── plantao.controller.test.ts     integração (Supabase real)
```

**Responsabilidades:**

| Camada | Responsabilidade |
|---|---|
| **Routes** | Mapeamento HTTP, registro de middlewares, validação Zod do payload. Não tem lógica de negócio. |
| **Controller** | Adaptação `req` → input do service, formatação `output` → `res`. Não tem regra de negócio. Não acessa banco diretamente. |
| **Service** | Regra de negócio. Orquestra repository + outros serviços. Validações de domínio (ex: "plantão > 12h dispara alerta"). |
| **Repository** | Único lugar que conhece o Supabase. Centraliza queries para reúso e mock em testes. |

**Regra:** rota nunca chama repository direto; controller nunca chama repository direto. Sempre passa pelo service.

RLS no Supabase reforça segurança no banco, mas a regra de negócio oficial continua no backend/service. Nenhuma transição de status, agenda, valor, negociação ou prontuário pode depender apenas de policy de banco ou cálculo no frontend.

---

## 4. Frontend — camadas

Cada módulo em `apps/frontend/src/modules/<nome>/`:

```
modules/plantoes/
├── api/
│   └── plantao.api.ts         Funções que chamam o backend
├── hooks/
│   ├── usePlantoes.ts         React Query (lista)
│   ├── usePlantao.ts          React Query (detalhe)
│   └── useCriarPlantao.ts     Mutation
├── components/                Componentes específicos do módulo
├── pages/                     Telas / rotas
├── stores/                    Zustand (apenas UI state, não dados de servidor)
└── __tests__/
```

**Regra:** dados de servidor sempre via React Query. Zustand apenas para estado de UI puramente local (modal aberto, aba selecionada, formulário multi-step).

Dados críticos como status de plantão, agenda, valores, negociação, disponibilidade e prontuário nunca vêm de Zustand, `localStorage` ou cache local como fonte oficial. O frontend pode exibir cache do React Query, mas deve invalidar/refazer consulta após toda ação crítica.

---

## 5. Padrão de comunicação API

- **REST** (não GraphQL no MVP).
- Versionamento na URL: `/api/v1/...`.
- **Request body**: JSON, validado por Zod.
- **Response**:
  - Sucesso: `{ data: ... }` com status 2xx.
  - Erro: `{ error: { code: string, message: string, details?: unknown } }` com status 4xx/5xx.
- Códigos de erro padronizados em `@shared/error-codes.ts`.

---

## 6. Decisões arquiteturais (ADRs resumidos)

### ADR-001 — Por que Supabase?
- Pros: PostgreSQL gerenciado, Auth pronto, Storage incluído, Realtime futuro, RLS nativo, custo baixo para MVP.
- Contras: vendor lock-in parcial. Mitigação: queries SQL padrão, não usar features exclusivas além de Auth/Storage/RLS.

Decisão implementada em 2026-07-13: **Supabase Auth é a única autoridade de autenticação**. O backend intermedeia cadastro e sessão, valida o access token no Supabase e aplica autorização e regras de negócio. Não há JWT próprio nem armazenamento duplicado de senha ou tokens.

### ADR-002 — Por que Express e não NestJS / Fastify?
- Stack atual já é Express; reaproveita conhecimento da LLM.
- Express é estável, comunidade ampla, integração fácil com Helmet, Zod, etc.
- NestJS aumentaria curva de aprendizado sem ganho proporcional no MVP.

### ADR-003 — Por que React Query?
- Cache automático, invalidação por chave, refetch em foco, retry policies.
- Substitui patterns manuais de `useState + useEffect` para fetch.
- Reduz bugs típicos (loading inconsistente, stale data).
- Mantém dados de servidor fora de Zustand/localStorage.

### ADR-004 — Por que Zustand (e não Redux)?
- Estado **global** só para UI (não para dados do servidor).
- Boilerplate mínimo, API simples, tipagem boa.
- Redux seria excessivo para o escopo (não há fluxos complexos de UI).

### ADR-005 — Por que monorepo?
- Compartilhar schemas Zod e tipos entre back e front.
- Build/test/lint coordenados.
- Mais simples para a cliente entender (um repo, não dois).

### ADR-006 — Por que pnpm?
- Velocidade, eficiência de disco (link em vez de cópia).
- Suporte nativo a workspaces.
- Compatível com o ecossistema npm.

### ADR-007 — Por que Tailwind + shadcn/ui?
- Tailwind acelera estilização sem CSS isolado por componente (resolve o problema dos 35 CSS paralelos do projeto antigo).
- shadcn/ui dá base acessível, customizável, sem dependência runtime.
- Design tokens em CSS variables permitem tema claro/escuro nativo.

### ADR-008 — Por que Asaas (e não Stripe Connect)?
- Decisão da cliente.
- Asaas tem split nativo via Wallet ID, suporte a Pix/boleto/cartão.
- Atende ao público brasileiro com menos atrito.
- Pagamentos e split ficam encapsulados em serviço próprio (`pagamento.service.ts` ou equivalente), nunca espalhados dentro de `plantao.service.ts`.

### ADR-009 — Por que Vitest (e não Jest)?
- Mais rápido (usa Vite/esbuild).
- API quase 100% compatível com Jest.
- Integração nativa com Vite no frontend.

### ADR-010 — Idioma português no código
- A cliente é leiga em programação; precisa relacionar código a regra de negócio.
- Domínio é todo em português (plantão, prontuário, paciente).
- Convenção: domínio em PT, infra técnica em EN (`createdAt`, `userId` em JWT).

---

## 7. Fluxo de dados típico (exemplo: criar plantão)

```

O fluxo técnico de plantão precisa refletir a regra de domínio aprovada:

```text
vago
  → convite_enviado
  → interesse_manifestado
  → família seleciona profissional
  → agendado
  → em_andamento
  → finalizado
```

Essa máquina de estados deve existir no backend, estar refletida no banco e ser apenas exibida pelo frontend.
Frontend                            Backend                     Banco
────────                            ───────                     ─────

[Página CriarPlantão]
  ↓ usuário envia formulário
[useCriarPlantao (mutation)]
  ↓ POST /api/v1/plantoes
                              [middleware: auth, helmet, rate]
                                ↓
                              [plantao.routes]
                                ↓ valida com Zod
                              [plantao.controller.criar]
                                ↓
                              [plantao.service.criar]
                                ↓ valida regra (24h max, alerta)
                              [plantao.repository.inserir]
                                ↓
                                                              [INSERT INTO plantoes ...]
                                                              [RLS check OK]
                                ←
                              [retorna Plantao]
                                ↓
                              [controller formata response]
  ← { data: { plantao } }
[useCriarPlantao invalida cache]
[UI atualiza lista]
```

---

## 8. Observabilidade

- **Logger estruturado** (winston ou pino) com níveis `debug | info | warn | error`.
- Todo log de request inclui: `requestId`, `userId` (se autenticado), método, rota, status, latência.
- **Sanitização obrigatória** de campos sensíveis (`token`, `password`, `senha`) antes de logar.
- Em produção: logs em formato JSON para parsing por agregador (Datadog, Logflare, etc.) — definição da ferramenta no momento do deploy.

Testes e logs prioritários devem cobrir: criação de plantão, convite, manifestação de interesse, seleção pela família, check-in, prontuário, check-out, cancelamento e pagamento.

---

## 9. Deploy (referência inicial)

- **Backend**: container Docker; deploy em Fly.io, Render, Railway ou similar.
- **Frontend**: build estático; deploy em Vercel, Netlify ou Cloudflare Pages.
- **Banco**: Supabase gerenciado (cloud).
- **CI/CD**: GitHub Actions executa lint, test, build, type-check em todo PR. Deploy automático em `main` para staging, manual para produção.

---

## 10. Diretrizes para a próxima LLM

- **Não crie pastas novas** sem necessidade. A estrutura acima é definitiva no MVP.
- **Não inverta camadas** (controller chamando repository, por exemplo). Quebra de regra arquitetural exige discussão.
- **Documente ADR adicional** se tomar uma decisão arquitetural não prevista aqui (criar `docs/novosistema/adr/ADR-XXX-titulo.md`).
- **Não introduza dependências grandes** (state managers alternativos, ORMs, frameworks UI) sem aprovação.
- **Prepare interface para WhatsApp**, mas trate a integração como futura/parcial até que a feature flag esteja ativa.

---

Versão: 1.1 | Última atualização: 2026-07-09
