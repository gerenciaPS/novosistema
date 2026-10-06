# Documentação do Novo Sistema "Quero Cuidar"

Este conjunto de documentos é o **ponto de partida** para a reconstrução completa do sistema, agora aplicando práticas senior de engenharia de software. Foi escrito para ser entregue a uma LLM (ou time de desenvolvimento) que vai começar o projeto **do zero**, sem aproveitar uma única linha do código antigo, mas preservando toda a regra de negócio validada e aprendendo com cada erro já corrigido.

> Se você é uma LLM lendo isto, **leia primeiro o `AGENT.md`**. Ele é o seu onboarding obrigatório. Não escreva uma linha de código sem ter lido aquele documento.

> Se você é a pessoa dona do produto iniciando uma nova sessão com uma LLM, abra **[`MENSAGEM_INICIAL_PARA_LLM.md`](./MENSAGEM_INICIAL_PARA_LLM.md)** e copie o texto pronto para colar na primeira mensagem.

---

## Validação local rápida

Com Docker Desktop aberto e o backend em execução, o smoke test cria somente dados sintéticos,
valida autenticação, materiais, preferências, contatos e acesso externo, e remove o usuário de teste
ao terminar:

```bash
pnpm exec supabase start
pnpm exec supabase migration up --local
pnpm --filter backend dev
pnpm smoke:local
```

Para a suíte completa de lint, tipos, testes e build, use `pnpm check`.

Se a porta 3000 estiver ocupada por outro backend, inicie uma instância local com
`PORT=3003 pnpm --filter backend start` e rode
`SMOKE_API_URL=http://127.0.0.1:3003/api/v1 pnpm smoke:local`.
O smoke recusa destinos fora de localhost e só informa sucesso após concluir a limpeza dos dados sintéticos.

---

## Para quem é este documento

- **A cliente (dona do produto)**: leiga em programação, mas com prática em trabalhar em parceria com uma LLM. Os documentos foram escritos em português claro para que ela consiga acompanhar e validar o progresso.
- **A próxima LLM (ou pessoa programadora)**: encontra aqui um onboarding completo do produto, regras de negócio, padrões técnicos, lições aprendidas e roadmap modular.

---

## Ordem de leitura recomendada

Para entender o produto e começar a codar com segurança, leia nesta ordem:

1. **[`AGENT.md`](./AGENT.md)** — Onboarding obrigatório. Regras invioláveis e como trabalhar no projeto.
2. **[`00-principios-do-produto.md`](./00-principios-do-produto.md)** — Leis máximas do produto e limites do marketplace.
3. **[`01-visao-geral.md`](./01-visao-geral.md)** — O que é o sistema, perfis de usuário, posicionamento jurídico.
4. **[`02-regras-de-negocio.md`](./02-regras-de-negocio.md)** — Regras críticas do negócio (plantão, prontuário, score, pagamentos).
5. **[`13-glossario-e-modelo-de-dominio.md`](./13-glossario-e-modelo-de-dominio.md)** — Significado oficial de cada conceito.
6. **[`14-maquinas-de-estado.md`](./14-maquinas-de-estado.md)** — Estados e transições das entidades principais.
7. **[`15-mapa-de-permissoes.md`](./15-mapa-de-permissoes.md)** — Matriz de acesso por perfil.
8. **[`16-feature-flags.md`](./16-feature-flags.md)** — Flags oficiais para ligar/desligar funcionalidades.
9. **[`03-arquitetura.md`](./03-arquitetura.md)** — Stack, camadas, decisões arquiteturais.
10. **[`04-licoes-aprendidas.md`](./04-licoes-aprendidas.md)** — Erros do projeto antigo e como evitá-los. **Leitura obrigatória antes de codar.**
11. **[`05-padroes-de-codigo.md`](./05-padroes-de-codigo.md)** — Nomenclatura, estrutura de pastas, convenções.
12. **[`06-design-system.md`](./06-design-system.md)** — Tokens de design, tema claro/escuro, componentes base.
13. **[`07-seguranca.md`](./07-seguranca.md)** — JWT, RLS, IDOR, sanitização de logs, OWASP.
14. **[`08-banco-de-dados.md`](./08-banco-de-dados.md)** — Schema, RLS policies, convenção de migrations.
15. **[`09-estrategia-de-testes.md`](./09-estrategia-de-testes.md)** — Pirâmide de testes, cobertura mínima, sem warnings Supabase.
16. **[`10-roadmap-modular.md`](./10-roadmap-modular.md)** — Ordem de implementação dos módulos e critério de "pronto".
17. **[`11-como-documentar-cada-modulo.md`](./11-como-documentar-cada-modulo.md)** — Template obrigatório de documentação por módulo.
18. **[`12-integracoes-externas.md`](./12-integracoes-externas.md)** — Asaas, Resend, Supabase Storage, geolocalização.
19. **[`17-cronograma-de-implantacao.md`](./17-cronograma-de-implantacao.md)** — Cronograma por semanas, marcos e go-live.

Depois, ao implementar cada módulo, consulte a documentação específica em [`modulos/`](./modulos/).

---

## Estrutura desta pasta

```
docs/novosistema/
├── README.md                          (este arquivo)
├── AGENT.md                           Onboarding obrigatório para LLM/dev
├── 00-principios-do-produto.md
├── 01-visao-geral.md
├── 02-regras-de-negocio.md
├── 03-arquitetura.md
├── 04-licoes-aprendidas.md
├── 05-padroes-de-codigo.md
├── 06-design-system.md
├── 07-seguranca.md
├── 08-banco-de-dados.md
├── 09-estrategia-de-testes.md
├── 10-roadmap-modular.md
├── 11-como-documentar-cada-modulo.md
├── 12-integracoes-externas.md
├── 13-glossario-e-modelo-de-dominio.md
├── 14-maquinas-de-estado.md
├── 15-mapa-de-permissoes.md
├── 16-feature-flags.md
├── 17-cronograma-de-implantacao.md
├── adrs/
├── exemplos/
└── modulos/
    ├── README.md
    ├── 00-fundacao.md
    ├── 01-autenticacao.md
    ├── 02-cadastros-perfis.md
    ├── 03-pacientes.md
    ├── 04-busca-profissionais.md
    ├── 05-plantoes.md
    ├── 06-checkin-checkout.md
    ├── 07-prontuario.md
    ├── 08-pagamentos.md
    ├── 09-financeiro.md
    ├── 10-avaliacoes-score-selo.md
    ├── 11-materiais.md
    └── 12-notificacoes.md
```

---

## Método de trabalho aprovado

A cliente escolheu o método **incremental por módulo**: para cada módulo do roadmap, a LLM implementa **backend + frontend juntos**, valida no navegador, escreve a documentação do módulo, e só então parte para o próximo. Isso permite que a cliente, mesmo sendo leiga, valide cada etapa antes de seguir adiante.

A ordem do roadmap está em [`10-roadmap-modular.md`](./10-roadmap-modular.md) e começa por **autenticação** (login, registro, recuperação de senha), depois **cadastros de perfil**, depois funções de negócio em ordem lógica.

---

## Decisões aprovadas

| Decisão | Escolha |
|---|---|
| **Backend** | Node.js + Express + TypeScript + Supabase + Redis |
| **Frontend** | React + Vite + TypeScript + Tailwind CSS + shadcn/ui + React Query + Zustand + Zod |
| **Testes** | Vitest (unit/integração) + Playwright (e2e) + fast-check (property-based) |
| **Idioma no código** | Português (tabelas, colunas, rotas, entidades) |
| **Gateway de pagamento** | **Asaas** (cobrança Pix/boleto/cartão + split via Wallet ID) |
| **Email** | Resend |
| **Storage de arquivos** | Supabase Storage |

---

## Princípios não negociáveis

Os pontos abaixo aparecem repetidos em vários documentos e são **regras de ouro**:

1. **RLS habilitada em toda tabela** no mesmo commit em que a tabela é criada.
2. **Validação de ownership** em toda query que acessa dados de outro usuário (camada extra além do RLS).
3. **Refresh token em cookie HttpOnly**; access token em memória; **nunca em localStorage**.
4. **Nunca logar segredos** (tokens, senhas, chaves). Implementar sanitização desde o dia 1.
5. **Testes co-localizados com a feature**, criados junto com o código, não depois.
6. **Tipos TypeScript gerados do schema do banco** (`supabase gen types`), CI falha se houver divergência.
7. **Sem `console.log` em produção**; só logger estruturado (winston/pino).
8. **Sem warnings do Supabase Advisor** no merge para `main`.
9. **Validação Zod** em entrada e saída de toda rota.
10. **Cada módulo termina com sua documentação atualizada** em `modulos/`.
11. **Manifestação de interesse não confirma plantão**; a família escolhe o profissional.
12. **Check-in, prontuário e check-out são inseparáveis**.

---

Versão: 1.1 | Última atualização: 2026-07-09
