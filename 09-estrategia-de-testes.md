# 09 — Estratégia de testes

> Por que testes não são opcionais, qual cobertura mínima, e como evitar os "warnings do Supabase" que existiam no projeto antigo.

---

## 1. Por que testes desde o dia 1

No projeto antigo o frontend tinha **zero testes**. O backend tinha ~100 testes, mas muitos mocavam o Supabase, mascarando bugs reais (ex: divergências schema↔código que só apareciam em produção). Vamos fazer diferente:

- ✅ **Teste co-localizado** com a feature (não em pasta separada distante).
- ✅ **Teste de integração usa Supabase real** (em projeto Supabase de teste).
- ✅ **Cobertura mínima de 80% em services** (regra de negócio).
- ✅ **Toda feature do roadmap inclui testes no escopo** (PR sem testes = PR rejeitado).
- ✅ **Pipeline falha em PR** se cobertura cair ou warning Supabase aparecer.

---

## 2. Pirâmide de testes

```
        /\
       /  \     E2E (Playwright) — 10%
      /────\    fluxos golden: cadastro→plantão→interesse→seleção→checkin→checkout→avaliação
     /      \
    /────────\  Integração — 30%
   /          \ controller + service + repository + Supabase real
  /────────────\
 /   Unit       \ Unit (Vitest) — 60%
/________________\ services puros, utils, hooks, componentes
```

---

## 3. Ferramentas

| Camada                           | Ferramenta                      |
| -------------------------------- | ------------------------------- |
| Unit + integração (backend)      | Vitest                          |
| Property-based (regras críticas) | fast-check                      |
| Componentes (frontend)           | Vitest + @testing-library/react |
| E2E                              | Playwright                      |
| Cobertura                        | c8 (built-in Vitest)            |
| HTTP mock (quando necessário)    | msw                             |
| Acessibilidade no e2e            | @axe-core/playwright            |

---

## 4. Convenções

### Localização

- Backend: `apps/backend/src/modules/<modulo>/__tests__/<arquivo>.test.ts`.
- Frontend: idem, ao lado do componente/hook.
- Fixtures e helpers compartilhados: `apps/backend/tests/fixtures/`.

### Nomenclatura

- Arquivo: `<unidade>.test.ts` para unit, `<unidade>.integration.test.ts` para integração, `<fluxo>.e2e.spec.ts` para e2e.
- `describe`: nome do que está sendo testado em português.
- `it` (ou `test`): "deve ..." em português.

```typescript
describe('PlantaoService.criar', () => {
  it('deve criar plantão com taxa 15% sobre valor bruto', async () => { ... });

  it('deve bloquear plantão com duração superior a 24h', async () => { ... });

  it('deve marcar alerta trabalhista quando duração > 12h', async () => { ... });
});
```

---

## 5. Tipos de teste detalhados

### 5.1 Unit (services puros)

Service recebe um repository **mockado**. Foca na **regra de negócio**.

```typescript
import { describe, it, expect, vi } from 'vitest';
import { PlantaoService } from '../plantao.service';

describe('PlantaoService.criar', () => {
  it('deve calcular taxa de 15% sobre valor bruto', async () => {
    const repoMock = { inserir: vi.fn().mockImplementation((p) => p) };
    const service = new PlantaoService(repoMock /* deps */);

    const plantao = await service.criar(
      {
        pacienteId: 'uuid',
        inicio: new Date('2026-06-01T08:00:00Z'),
        duracaoHoras: 8,
        valorBruto: 200,
        modo: 'inteligente',
      },
      'familia-uuid',
    );

    expect(plantao.taxaPlataforma).toBe(30); // 15% de 200
    expect(plantao.valorLiquido).toBe(170);
  });
});
```

### 5.2 Integração (controller + Supabase real)

Roda contra um **projeto Supabase de teste**. Setup isolado por suíte.

```typescript
// apps/backend/tests/setup.ts
import { beforeEach } from 'vitest';
import { supabaseTest } from './supabase-test-client';

beforeEach(async () => {
  await supabaseTest.rpc('reset_test_data'); // função SQL que limpa tabelas
});
```

```typescript
describe('POST /plantoes (integração)', () => {
  it('deve criar plantão para família autenticada e persistir no banco', async () => {
    const familia = await criarFamiliaTeste();
    const paciente = await criarPacienteTeste(familia.id);
    const token = await loginFamilia(familia);

    const res = await request(app)
      .post('/api/v1/plantoes')
      .set('Authorization', `Bearer ${token}`)
      .send({ pacienteId: paciente.id /* ... */ });

    expect(res.status).toBe(201);
    expect(res.body.data.familiaId).toBe(familia.id);

    const { data } = await supabaseTest
      .from('plantoes')
      .select()
      .eq('id', res.body.data.id)
      .single();
    expect(data).not.toBeNull();
  });

  it('deve impedir acesso a paciente de outra família (IDOR)', async () => {
    const familiaA = await criarFamiliaTeste();
    const familiaB = await criarFamiliaTeste();
    const pacienteB = await criarPacienteTeste(familiaB.id);
    const tokenA = await loginFamilia(familiaA);

    const res = await request(app)
      .post('/api/v1/plantoes')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ pacienteId: pacienteB.id /* ... */ });

    expect(res.status).toBe(403);
  });
});
```

### 5.3 Property-based (fast-check) para regras críticas

Use para regras matemáticas/lógicas que devem valer para qualquer entrada válida:

```typescript
import * as fc from 'fast-check';

describe('cálculo de score', () => {
  it('score nunca ultrapassa 5.0', () => {
    fc.assert(
      fc.property(
        fc.float({ min: 0, max: 5, noNaN: true }),
        fc.float({ min: 0, max: 1, noNaN: true }),
        fc.float({ min: 0, max: 1, noNaN: true }),
        fc.float({ min: 0, max: 1, noNaN: true }),
        (mediaNotas, taxaConclusao, respConsistencia, _consistencia) => {
          const score = calcularScore({
            mediaNotas,
            taxaConclusao,
            tempoResposta: respConsistencia,
            consistencia: _consistencia,
          });
          expect(score).toBeGreaterThanOrEqual(0);
          expect(score).toBeLessThanOrEqual(5);
        },
      ),
    );
  });
});
```

### 5.4 Componentes React

```typescript
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BotaoSalvar } from './BotaoSalvar';

describe('BotaoSalvar', () => {
  it('deve chamar onClick quando o usuário clica', async () => {
    const onClick = vi.fn();
    render(<BotaoSalvar onClick={onClick}>Salvar</BotaoSalvar>);

    await userEvent.click(screen.getByRole('button', { name: /salvar/i }));
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('deve mostrar estado de carregamento', () => {
    render(<BotaoSalvar carregando>Salvar</BotaoSalvar>);
    expect(screen.getByRole('button')).toBeDisabled();
  });
});
```

### 5.5 E2E (Playwright)

Fluxos golden por perfil:

```typescript
// e2e/familia-criar-plantao.spec.ts
import { test, expect } from '@playwright/test';

test('família cria plantão de 8h em escala inteligente', async ({ page }) => {
  await loginFamilia(page);
  await page.goto('/plantoes/novo');

  await page.selectOption('select[name=paciente]', { label: 'Maria Silva' });
  await page.fill('input[name=inicio]', '2026-06-15T08:00');
  await page.fill('input[name=duracaoHoras]', '8');
  await page.selectOption('select[name=modo]', 'inteligente');
  await page.fill('input[name=valorBruto]', '200');

  await page.click('button:has-text("Criar plantão")');
  await expect(page.locator('text=Plantão criado')).toBeVisible();
});
```

Fluxos golden mínimos (cobertura obrigatória):

1. Cadastro de família → completar perfil → cadastrar paciente.
2. Cadastro de profissional → completar perfil (com vídeo e foto) → aparecer na busca.
3. Família cria demanda de plantão → profissionais manifestam interesse → família visualiza interessados → família escolhe profissional → profissional recebe confirmação → plantão entra na agenda → check-in → prontuário → check-out → pagamento.
4. Negociação com 3 rodadas (aceita e sem acordo).
5. Avaliação após pagamento.

Base de homologação implementada entre 2026-07-28 e 2026-07-29:

- rota protegida redireciona para login;
- validação local e erro seguro de credenciais inválidas;
- login familiar com usuário temporário criado apenas no Supabase local;
- onboarding obrigatório, validações, logout e nova proteção da sessão;
- viewports de 375 px e 412 px sem rolagem horizontal;
- temas claro e escuro e auditoria Axe sem violações sérias ou críticas nas telas cobertas.
- caminho golden da família concluído em navegador real: login → perfil em três etapas → renovação
  de sessão → cadastro da primeira pessoa assistida em quatro etapas → cálculo de IMC → detalhe;
- caminho golden profissional concluído em navegador real: dados em cinco etapas → cinco mídias
  privadas por tickets assinados → perfil liberado → outra conta familiar encontra o cuidador na
  busca por distância e visualiza categoria e preço;
- caminho operacional de plantão concluído: família cria demanda aberta → cuidador vê a
  oportunidade sem o nome do paciente → manifesta interesse → família visualiza a mensagem e faz a
  seleção → plantão fica agendado → cobrança Pix pendente → check-in com câmera e geolocalização
  simuladas → prontuário Tipo 2 completo → check-out com PIN → pagamento confirmado → avaliação
  familiar com nota decimal e comentários público/privado;
- negociação validada nas duas saídas oficiais: proposta aceita após dupla confirmação, com valor
  travado, e terceira rodada recusada, com histórico `sem_acordo` antes da reabertura atômica da
  demanda como `vago`/`demanda_aberta` e sem profissional vinculado;
- presença excepcional validada fora da janela: a aprovação familiar cria
  `checkin_excepcional` e inicia o plantão; a recusa mantém o plantão agendado e não cria evento de
  presença;
- compromissos futuros validados com consentimento: reagendamento recusado preserva o período,
  reagendamento aceito preserva valor e duração, série aceita cria todas as ocorrências no intervalo
  escolhido e série recusada não cria plantões parciais;
- abastecimento validado durante o cuidado: família cadastra material e lembrete de recompra,
  profissional registra consumo somente após check-in e a família visualiza saldo, relatório de
  compras e alerta crítico de estoque;
- as telas e regras financeiras internas usam o Supabase local real; somente a fronteira do Asaas é
  substituída por fixture determinística porque o ambiente não possui credenciais de sandbox;
- dados E2E criados somente no Supabase local e removidos automaticamente ao final.

Os cinco fluxos golden mínimos, os compromissos futuros e o abastecimento estão cobertos no navegador por doze testes
Playwright. A cobrança e o
webhook reais do Asaas permanecem como homologação externa com credenciais válidas de sandbox.

---

## 6. Cobertura mínima

| Camada                                         | Cobertura mínima                    |
| ---------------------------------------------- | ----------------------------------- |
| Services (regra de negócio)                    | 80%                                 |
| Controllers + repositories                     | 70% (linha)                         |
| Componentes UI (críticos: formulários, fluxos) | 70%                                 |
| Componentes UI (visuais simples)               | sem mínimo                          |
| E2E                                            | fluxos golden cobertos (não mede %) |

CI bloqueia merge se cobertura cair em relação a `main`.

---

## 7. Setup do projeto Supabase de teste

- Projeto Supabase **separado** do de produção e do de dev.
- Migrations aplicadas antes da suíte.
- Função `reset_test_data()` que limpa tabelas em ordem (respeitando FKs).
- Seeds mínimos via helpers (`criarFamiliaTeste`, `criarPacienteTeste`).
- Em CI: rodar contra Supabase local (`supabase start`) para velocidade e isolamento.

---

## 8. Testes obrigatórios por feature

Para cada feature, no mínimo:

- **Caminho feliz** (1 cenário).
- **Validação Zod** (entrada inválida).
- **Ownership** (usuário tenta acessar dado de outro).
- **Regras de negócio** (limites, alertas, transições de status).
- **Erro de banco** (constraint violada).

---

## 9. Warnings do Supabase

Causas típicas dos warnings que existiam:

- RLS não habilitada em tabela pública.
- Function `SECURITY DEFINER` sem `search_path`.
- Policies redundantes ou conflitantes.
- PostGIS no schema `public` (mover para schema `extensions`).

**Estratégia para evitar:**

- Template de migration **força** RLS + policy.
- Linter de SQL no CI (ex: `sqlfluff`) com regras customizadas.
- Rodar `supabase advisor` em CI; falhar em warnings novos.

---

## 10. Anti-patterns proibidos

- ❌ Testar mock do Supabase em vez do Supabase real em integração.
- ❌ `expect(true).toBe(true)` ou testes que sempre passam.
- ❌ Snapshot testing extensivo (frágil; usar apenas em UI estática).
- ❌ Pular teste com `.skip` sem ticket associado.
- ❌ Variável global mutável em testes (race conditions).
- ❌ Depender de ordem de execução entre testes.
- ❌ Esperar fixed time (`setTimeout`). Use `vi.useFakeTimers()` ou polling.

---

## 11. Testes obrigatórios derivados de bugs reais

### 11.1 Manifestação de interesse não confirma plantão

Quando uma demanda é enviada para vários profissionais, mais de um pode manifestar interesse, mas somente um pode ser selecionado pela família e virar profissional do plantão.

### 11.2 Família visualiza interessados

Teste obrigatório:

1. Profissional clica "Tenho interesse".
2. Família recebe notificação.
3. Família abre lista de interessados.
4. Família escolhe um profissional.

### 11.3 Check-in fora da janela

Cobrir:

- plantão passado não permite check-in;
- plantão futuro fora da janela não permite check-in;
- dentro da janela permite;
- fora da janela mostra "Solicitar check-in excepcional";
- família pode aprovar;
- somente após aprovação libera check-in/prontuário.

### 11.4 Prontuário vinculado ao plantão ativo

Cobrir:

- antes do check-in: prontuário bloqueado;
- após check-in: prontuário liberado;
- após check-out: prontuário não editável.

### 11.5 Disponibilidade real na busca

Cobrir:

- profissional sem disponibilidade naquele horário não aparece para escalação direta;
- profissional com plantão conflitante não aparece;
- indisponível pode aparecer na busca geral sinalizado, mas não clicável para contratação direta.

### 11.6 Cancelamento correto

Cobrir:

- cancelar profissional não cancela a necessidade do plantão;
- plantão volta para `vago`;
- cancelar plantão cancela a demanda inteira.

### 11.7 Paciente integrado ao calendário

Cobrir:

- família cria paciente;
- calendário mostra o paciente;
- família exclui paciente;
- calendário deixa de mostrar;
- calendário não exibe nomes órfãos ou mockados.

### 11.8 Negociação correta

Cobrir:

- se família aceita valor base, não abre negociação;
- se propõe valor diferente, abre negociação;
- máximo de 3 rodadas;
- piso de 70%;
- após aceite, valor trava.

### 11.9 Mobile/PWA

Cobrir:

- check-in usando câmera;
- geolocalização;
- bottom navigation;
- formulário com teclado aberto;
- sem scroll horizontal em 320 px.

### 11.10 Central de Gestão da Assistência

Cobertura mínima obrigatória:

- família A não acessa calendário de paciente da família B;
- profissional vê somente sua agenda e não vê valores de terceiros;
- troca de pessoa assistida não mistura plantões, cobertura ou totais;
- visões mês, semana, dia e agenda representam os mesmos eventos oficiais;
- plano sem plantão gera lacuna; dia sem plano não gera falsa falta de cobertura;
- recorrência expande todos os dias, dias úteis, finais de semana, dias escolhidos e datas
  personalizadas;
- plantão 19:00–07:00 cruza dia e mês sem duplicar ocorrência ou custo;
- copiar/repetir preserva a necessidade de aceite profissional;
- conflito em uma ocorrência reverte toda a criação em lote;
- repetição da mesma requisição não duplica plantões;
- previsto, pendente, pago e estornado batem com `plantoes` e `pagamentos`;
- alteração, cancelamento, reagendamento e webhook atualizam a central;
- ações rápidas respeitam status e permissões;
- navegação contextual abre plantão, presença, prontuário e pagamento corretos;
- 375 px, 412 px e desktop funcionam nos temas claro/escuro, por teclado e sem violações Axe
  sérias ou críticas.

---

## 12. Comandos

```bash
pnpm test                # unit + integração
pnpm test:watch
pnpm test:coverage
pnpm test:e2e            # playwright
pnpm --filter frontend test:e2e:ui  # playwright modo interativo

# CI
pnpm test --coverage --reporter=verbose
```

---

Versão: 1.6 | Última atualização: 2026-07-30
