# AGENT.md — Onboarding obrigatório

> **Leia este documento INTEGRALMENTE antes de escrever qualquer linha de código.** Se você é uma LLM iniciando uma sessão no projeto, esta é sua primeira tarefa. Não pule.

---

## 1. Identidade do projeto

- **Nome oficial**: Quero Cuidar. "Plataforma Presença" pode aparecer apenas em documentos históricos, não em nomes de código, UI ou banco.
- **O que é**: marketplace de intermediação tecnológica em saúde domiciliar. Conecta famílias e empresas a profissionais autônomos (cuidadores, técnicos de enfermagem, enfermeiros, profissionais assistentes).
- **Posicionamento jurídico crítico**: a plataforma é **apenas intermediadora digital**. Não emprega, não presta cuidado direto, não supervisiona tecnicamente. Toda decisão técnica deve preservar esse posicionamento.
- **Público**: famílias com pacientes em domicílio, empresas de home care (futuro) e profissionais autônomos de saúde.

---

## 2. Stack obrigatória

Não troque a stack sem aprovação explícita da pessoa dona do produto.

### Backend
- **Node.js 20+** (LTS)
- **TypeScript 5+** (modo `strict`)
- **Express 4+** (framework HTTP)
- **Supabase** (PostgreSQL gerenciado + Auth + Storage + Realtime)
- **Redis** (cache e sessões; em desenvolvimento pode ser opcional via feature flag)
- **Zod** (validação de entrada/saída)
- **Vitest** (testes unitários e de integração)
- **Winston** ou **Pino** (logger estruturado)
- **Helmet**, **CORS**, **express-rate-limit** (segurança)
- **Supabase Auth** (senha, email, sessão e MFA; validado pelo backend)
- **Resend** (envio de email)

### Frontend
- **React 19+** + **Vite 7+**
- **TypeScript 5+** (modo `strict`)
- **React Router DOM 7+**
- **Tailwind CSS v4** (com `@theme` e CSS variables)
- **shadcn/ui** (base de componentes acessíveis)
- **React Query (TanStack Query)** (cache e estado servidor)
- **Zustand** (estado UI local; nunca para dados do servidor)
- **react-hook-form** + **Zod** (formulários)
- **Vitest** + **Testing Library** + **Playwright** (testes)

### Compartilhado
- **pnpm** ou **npm workspaces** (monorepo)
- **ESLint** + **Prettier** + **Husky** + **lint-staged**
- **Conventional Commits**

---

## 3. Estrutura do monorepo

```
quero-cuidar/
├── apps/
│   ├── backend/                Node + Express + Supabase
│   │   ├── src/
│   │   │   ├── modules/        Um diretório por módulo (DDD)
│   │   │   ├── shared/         Utils, types, constants comuns
│   │   │   ├── config/         Env vars validadas com Zod
│   │   │   ├── database/       migrations/, supabase client
│   │   │   ├── middlewares/    Global middlewares
│   │   │   └── index.ts        Bootstrap do servidor
│   │   ├── tests/
│   │   └── package.json
│   └── frontend/               React + Vite
│       ├── src/
│       │   ├── modules/        Espelha o backend (auth, plantoes, etc.)
│       │   ├── components/
│       │   │   ├── ui/         Wrappers de shadcn/ui
│       │   │   └── layout/
│       │   ├── lib/            api client, query client
│       │   ├── routes/         Definição de rotas
│       │   └── main.tsx
│       └── package.json
├── packages/
│   └── shared/                 Types Zod, design tokens, constantes
├── docs/
│   └── novosistema/            Você está aqui
├── pnpm-workspace.yaml
└── package.json
```

> Detalhes completos em [`05-padroes-de-codigo.md`](./05-padroes-de-codigo.md).

---

## 4. Regras invioláveis (NÃO faça nunca)

| ❌ Nunca faça | ✅ Faça |
|---|---|
| Commitar arquivos `.env` | Use `.env.example` com placeholders |
| Logar tokens, senhas, chaves, ou URLs com tokens | Implemente `sanitizeForLog()` e use em todo logger |
| Armazenar access ou refresh token em `localStorage` | Refresh em cookie `HttpOnly` + access em memória |
| Criar tabela sem `ENABLE ROW LEVEL SECURITY` no mesmo arquivo | Tabela + RLS + policies sempre juntos na mesma migration |
| Confiar apenas em RLS para isolar dados | Validar ownership no código **e** usar RLS como segunda camada |
| Usar a `service_role` key em rotas de API | Reservar `service_role` para crons e jobs internos |
| Buscar com `WHERE token = ?` em coluna não indexada com bcrypt | Use hash HMAC-SHA256 indexável para lookup |
| Misturar nomes `userId` e `id` em JWT payload | Definir uma única interface `JWTPayload` e usá-la em todo lugar |
| Usar `axios` cru em algum serviço do frontend | Sempre via instância centralizada com interceptor |
| Comentar código de verificação de email | Use feature flag (`EMAIL_VERIFICATION_REQUIRED=true`) |
| Deixar botão de "modo desenvolvedor" no build de produção | `if (import.meta.env.DEV)` ou flag explícita |
| Usar `localStorage` como fonte de verdade de dados de negócio | Servidor é a fonte de verdade; cache no React Query |
| Tratar "Tenho interesse" como plantão confirmado | Registrar interesse, notificar a família e aguardar escolha da família |
| Confirmar automaticamente o primeiro profissional interessado | Quando houver múltiplos interessados, somente a família escolhe o profissional final |
| Fazer check-in fora da janela sem autorização | Solicitar check-in excepcional e aguardar aprovação explícita da família |
| Liberar prontuário sem plantão em andamento | Editar prontuário apenas após check-in válido e antes do check-out |
| Decidir regra crítica no frontend/localStorage | Backend e banco são fonte oficial para status, agenda, disponibilidade, valores, notificações, prontuário e financeiro |
| Mostrar tela sem resultado sem orientação | Explicar o próximo passo, como criar demanda de plantão quando não houver profissionais disponíveis |
| `console.log` no código de produção | Logger estruturado com níveis (debug/info/warn/error) |
| Mockar Supabase em testes de integração | Use Supabase real em ambiente de teste isolado |
| Subir PR sem testes para a nova feature | Teste co-localizado é parte do escopo da feature |
| Ignorar warnings do Supabase Advisor | CI deve falhar se houver warning novo |

---

## 5. Convenções de código

### Nomenclatura (português onde fizer sentido)

- **Tabelas**: plural, snake_case, português — `pacientes`, `plantoes`, `prontuarios`, `avaliacoes`.
- **Colunas**: snake_case, português — `nome_completo`, `data_nascimento`, `criado_em`, `atualizado_em`.
- **Rotas**: kebab-case, plural, português — `POST /api/v1/plantoes`, `GET /api/v1/pacientes/:id`.
- **Types TS**: PascalCase, português — `Paciente`, `Plantao`, `Prontuario`.
- **Variáveis em código**: camelCase, português para domínio, inglês para infra — `paciente`, `plantaoId`, mas `isLoading`, `httpClient`, `createdAt` (quando é convenção universal).
- **Arquivos**: kebab-case — `criar-plantao.service.ts`, `plantao.controller.ts`.

### Imports

- Imports absolutos via path aliases (`@modules/...`, `@shared/...`).
- Ordem: bibliotecas externas → módulos internos → relativos → tipos.
- Sem imports circulares (regra de ESLint).

### Tipagem

- `strict: true` no `tsconfig.json`. Nada de `any` sem justificativa em comentário.
- Tipos do banco gerados via `supabase gen types typescript`. Não escreva tipos de tabela à mão.
- Schemas Zod em `packages/shared` quando o tipo é usado nos dois lados (frontend e backend).

---

## 6. Como rodar o projeto

```bash
# Instalar dependências (raiz do monorepo)
pnpm install

# Backend
pnpm --filter backend dev          # tsx watch
pnpm --filter backend test         # vitest
pnpm --filter backend test:watch
pnpm --filter backend migrate up   # aplicar migrations
pnpm --filter backend lint

# Frontend
pnpm --filter frontend dev         # vite
pnpm --filter frontend test
pnpm --filter frontend test:e2e    # playwright
pnpm --filter frontend lint

# Gerar tipos do schema do Supabase
pnpm types:generate
```

Variáveis de ambiente em `apps/backend/.env` e `apps/frontend/.env`. Use `.env.example` como referência.

---

## 7. Fluxo de trabalho por feature

A cada feature/módulo, siga **rigorosamente** este ciclo:

1. **Ler** a documentação do módulo em [`modulos/`](./modulos/) e as regras de negócio aplicáveis.
2. **Migration**: criar tabela(s) com `ENABLE ROW LEVEL SECURITY` + policies no mesmo arquivo.
3. **Gerar tipos**: rodar `pnpm types:generate` e commitar.
4. **Backend**: schema Zod → service → controller → rota.
5. **Testes**: unit para service, integração para controller (Supabase real).
6. **Frontend**: hook React Query → tela com shadcn/ui → testes.
7. **Validar manualmente** no navegador, com pelo menos 2 cenários (sucesso e erro).
8. **Atualizar a documentação** do módulo em `modulos/XX-nome.md` (template em [`11-como-documentar-cada-modulo.md`](./11-como-documentar-cada-modulo.md)).
9. **PR**: mensagem em Conventional Commits, checklist de PR completo.

---

## 8. Checklist obrigatório de PR

Antes de marcar um PR como pronto:

- [ ] Migrations criam tabelas com `ENABLE RLS` + policies no mesmo arquivo.
- [ ] Tipos TS regenerados do schema (`supabase gen types`).
- [ ] Toda rota nova tem schema Zod de entrada e saída.
- [ ] Toda query que acessa dados de outro usuário valida ownership explicitamente.
- [ ] Nenhum segredo aparece em log (verifique buscando por `token`, `password`, `secret`).
- [ ] Testes co-localizados criados (unit + integração quando aplicável).
- [ ] `pnpm lint` passa sem erros.
- [ ] `pnpm test` passa.
- [ ] Supabase Advisor não emite warnings novos.
- [ ] Documentação do módulo atualizada em `docs/novosistema/modulos/`.
- [ ] Validação manual feita e descrita no PR ("como testar").
- [ ] Frontend testado em tema claro **e** escuro.
- [ ] Frontend acessível por teclado e leitor de tela nos pontos principais.
- [ ] **Testado em mobile real (ou DevTools iPhone SE 375 px e Pixel 412 px)**: sem scroll horizontal, ação primária alcançável com o polegar, áreas de toque ≥ 44 px, formulário funciona com teclado virtual aberto. Ver "Teste do polegar" em [`06-design-system.md §7.10`](./06-design-system.md#710-teste-do-polegar).

---

## 9. Onde encontrar cada coisa

| Procurando... | Vá para |
|---|---|
| Regras de negócio | [`02-regras-de-negocio.md`](./02-regras-de-negocio.md) |
| Princípios do produto | [`00-principios-do-produto.md`](./00-principios-do-produto.md) |
| Glossário do domínio | [`13-glossario-e-modelo-de-dominio.md`](./13-glossario-e-modelo-de-dominio.md) |
| Máquinas de estado | [`14-maquinas-de-estado.md`](./14-maquinas-de-estado.md) |
| Mapa de permissões | [`15-mapa-de-permissoes.md`](./15-mapa-de-permissoes.md) |
| Feature flags | [`16-feature-flags.md`](./16-feature-flags.md) |
| Lista de bugs do projeto antigo e como evitar | [`04-licoes-aprendidas.md`](./04-licoes-aprendidas.md) |
| Cores, fontes, espaçamentos | [`06-design-system.md`](./06-design-system.md) |
| Tabelas, RLS, índices | [`08-banco-de-dados.md`](./08-banco-de-dados.md) |
| Como testar | [`09-estrategia-de-testes.md`](./09-estrategia-de-testes.md) |
| Ordem de implementação dos módulos | [`10-roadmap-modular.md`](./10-roadmap-modular.md) |
| Template de doc de módulo | [`11-como-documentar-cada-modulo.md`](./11-como-documentar-cada-modulo.md) |
| Integração com Asaas, Resend, etc. | [`12-integracoes-externas.md`](./12-integracoes-externas.md) |

---

## 10. Atitudes esperadas da LLM

- **Pergunte se tiver dúvida real**, não suponha. Mas não pergunte coisas que já estão nesta documentação.
- **Sempre prefira editar** arquivos existentes a criar novos. Nunca crie documentação espontânea fora de `docs/novosistema/`.
- **Nunca implemente sem teste**. Teste é parte da feature, não etapa opcional.
- **Nunca avance um módulo sem atualizar a doc** em `modulos/`.
- **Comunique-se em português** com a pessoa dona do produto. Ela é leiga em programação.
- **Diga "não sei"** quando não souber. É melhor admitir do que inventar.

---

## 11. Regra de ouro

> Toda decisão técnica deve responder, antes de ser feita, a três perguntas:
> 1. **Isto compromete a segurança ou a privacidade dos dados de algum usuário?** Se sim, pare e revise.
> 2. **Isto cria dívida técnica que outra LLM ou pessoa vai ter que pagar depois?** Se sim, pense de novo.
> 3. **A pessoa dona do produto vai conseguir validar isso no navegador?** Se não, refaça o plano até que sim.

Se você não conseguir responder com clareza às três, **pause e converse** com a pessoa dona do produto antes de continuar.

Leis máximas do produto:

- Backend manda.
- Interesse não confirma.
- Família escolhe.
- Check-in, prontuário e check-out são inseparáveis.
- Nada crítico vem de `localStorage`.
- Nunca repetir os bugs do sistema antigo.

---

Versão: 1.1 | Última atualização: 2026-07-09
