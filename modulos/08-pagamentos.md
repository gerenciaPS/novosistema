# Módulo 08 — Pagamentos (Asaas)

> Status: 🟡 Pronto tecnicamente — sandbox Asaas e validação da dona do produto pendentes
> Última atualização: 2026-07-29

---

## 1. Objetivo

Cobrar a família pelo plantão via **Asaas** (Pix, boleto ou cartão de crédito) e repassar automaticamente a parte do profissional para sua **Wallet ID** após o prazo de contestação, retendo a taxa da plataforma de 15%.

---

## 2. Regras de negócio aplicáveis

Ver [02-regras-de-negocio.md §8](../02-regras-de-negocio.md#8-pagamento-e-financeiro).

- Cobrança no momento do agendamento (Pix/boleto imediato; cartão pré-autorização).
- Captura após check-in confirmado.
- Repasse via Wallet ID após check-out + período de contestação (24h MVP).
- Liberação depende de check-in, check-out, prontuário finalizado e término do período de contestação.
- Motor versionado por selo ativo; a política comercial vigente mantém 15% para todos os níveis.
- Cancelamento > 24h: estorno total.
- Profissional responsável pela nota fiscal; plataforma só pela taxa.

---

## 3. Modelo de dados

```sql
CREATE TABLE pagamentos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plantao_id UUID UNIQUE NOT NULL REFERENCES plantoes(id),
  asaas_cobranca_id VARCHAR(100),
  asaas_external_reference VARCHAR(100) UNIQUE NOT NULL,
  asaas_customer_id VARCHAR(100) NOT NULL,    -- ID do customer Asaas (família)
  asaas_wallet_id_recebedor VARCHAR(100),     -- Wallet ID do profissional
  asaas_transfer_id VARCHAR(100),

  metodo VARCHAR(15) NOT NULL CHECK (metodo IN ('PIX','BOLETO','CREDIT_CARD')),
  valor_bruto NUMERIC(10,2) NOT NULL,
  taxa_plataforma NUMERIC(10,2) NOT NULL,
  valor_liquido NUMERIC(10,2) NOT NULL,

  status VARCHAR(20) NOT NULL CHECK (status IN ('PENDING','RECEIVED','CONFIRMED','OVERDUE','REFUNDED','CHARGEBACK','CANCELLED')),

  integracao_status VARCHAR(15) NOT NULL,
  repasse_status VARCHAR(15) NOT NULL,
  estorno_status VARCHAR(20) NOT NULL,

  pix_qr_code TEXT,
  pix_copia_cola TEXT,
  boleto_url TEXT,

  pago_em TIMESTAMPTZ,
  transferido_em TIMESTAMPTZ,
  estornado_em TIMESTAMPTZ,
  contestacao_ate TIMESTAMPTZ,

  criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE webhooks_asaas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  evento_id VARCHAR(100) UNIQUE NOT NULL,
  evento VARCHAR(50) NOT NULL,
  payload JSONB NOT NULL,
  processado_em TIMESTAMPTZ,
  erro TEXT,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

`perfis_familia` e `perfis_profissional` ganham:

- `asaas_customer_id` (família).
- `asaas_subaccount_id`, `asaas_wallet_id` (profissional).

A migration real é `20260727100000_pagamentos_asaas.sql`. Ela inclui RLS, índices, gatilho de
contestação, gatilho de estorno no cancelamento e uma função transacional com `SKIP LOCKED` para
reservar repasses sem duplicidade entre workers.

---

## 4. Endpoints REST

| Método | Rota                                    | Descrição                                                  |
| ------ | --------------------------------------- | ---------------------------------------------------------- |
| POST   | `/api/v1/pagamentos/cobrar`             | Cria ou recupera a cobrança idempotente do plantão         |
| GET    | `/api/v1/pagamentos/plantao/:plantaoId` | Consulta o pagamento pelo plantão                          |
| GET    | `/api/v1/pagamentos/:id`                | Detalhe                                                    |
| POST   | `/api/v1/pagamentos/:id/estornar`       | Estorno (interno ou family solicitação)                    |
| POST   | `/webhooks/asaas`                       | Recebe webhook do Asaas (público com verificação de token) |

O saldo consolidado do profissional permanece no Módulo 9 — Financeiro, evitando duplicar o
mesmo endpoint em dois módulos.

Detalhes da integração: [12-integracoes-externas.md §2](../12-integracoes-externas.md#2-asaas--gateway-de-pagamento).

---

## 5. Telas e componentes

| Rota                  | Página                                                        |
| --------------------- | ------------------------------------------------------------- |
| `/plantoes/:id/pagar` | `PaymentPage` (método, Pix, boleto/cartão hospedado e status) |

As telas consolidadas de extrato da família e do profissional pertencem ao Módulo 9.

---

## 6. Casos de uso

### Caso 1: Família paga via Pix

1. Após agendar plantão, vai para `/plantoes/X/pagar`.
2. Escolhe "Pix".
3. Backend cria/reutiliza o customer e chama o Asaas com `billingType=PIX`.
4. Frontend exibe QR Code + copia-e-cola.
5. Usuária paga no app do banco. Asaas envia webhook `PAYMENT_RECEIVED`.
6. Backend marca pagamento como pago, plantão segue como `agendado`.

### Caso 2: Check-out → repasse ao profissional

1. Após check-out + 24h sem contestação, o worker reserva e dispara a transferência via Asaas.
2. Wallet ID do profissional recebe R$ 170 (R$ 200 - R$ 30 de taxa).
3. Profissional vê saldo atualizado.

### Caso 3: Estorno total

1. Família cancela plantão com 48h de antecedência.
2. Backend chama `POST /payments/{id}/refund` no Asaas.
3. Webhook `PAYMENT_REFUNDED` chega; status atualiza.

---

## 7. Testes

- Unit: cálculo de taxa, idempotência por `external_reference`.
- Integração: criar cobrança no sandbox do Asaas, webhook simulado.
- E2E: pagar via Pix (sandbox) e ver status atualizar.

---

## 8. Decisões técnicas

| Decisão                                      | Por quê                                                               |
| -------------------------------------------- | --------------------------------------------------------------------- |
| `external_reference = plantao.id`            | Conciliação e recuperação segura após falha                           |
| Webhook em tabela `webhooks_asaas`           | Auditoria + retry caso processamento falhe                            |
| Cobrança sem split + transferência posterior | O split do Asaas é imediato e não respeitaria as 24h                  |
| Customer criado sob demanda                  | Não duplicar pagadores; subconta exige onboarding regulatório próprio |

### 8.1 Atualização obrigatória em relação ao plano inicial

A documentação oficial atual do Asaas informa que o split ocorre automaticamente no recebimento e
não aceita data futura. Para preservar a regra máxima do produto, a implementação cria a cobrança
sem split e, depois das quatro condições (pagamento, check-in/check-out, prontuário e contestação),
faz `POST /v3/transfers/` para a Wallet vinculada. Esta é a alternativa indicada pelo próprio Asaas
para repasses em data futura.

O cartão usa a `invoiceUrl` hospedada pelo Asaas, portanto o Quero Cuidar não recebe nem armazena
dados de cartão. Após o check-in, a cobrança hospedada é confirmada de forma idempotente quando o
webhook já registrou `RECEIVED/CONFIRMED`; se o provedor ainda estiver pendente, o estado fica
`pagamento_pendente` e é sincronizado automaticamente quando o webhook chegar. Não há captura
direta nem manipulação de cartão no MVP.

---

## 9. Pendências

- [x] Motor versionado por nível de selo, com snapshot imutável no pagamento.
- [ ] Definir e aprovar percentuais comerciais diferentes para Bronze, Prata e Ouro.
- [ ] Pré-autorização com captura direta de cartão (fora do MVP; exigiria estratégia PCI própria).
- [ ] Provisionamento regulatório da subconta profissional (renda/faturamento e KYC exigidos pelo Asaas).
- [ ] Validação ponta a ponta com credenciais reais do sandbox e Wallet ID vinculada.
- [ ] Múltiplos métodos por plantão (parcelamento, dividir entre familiares).
- [ ] Antecipação para o profissional (recebível futuro).

---

## 10. Como validar manualmente

1. Configure `.env` com chaves do **sandbox** do Asaas.
2. Agende um plantão → escolha "Pix".
3. Veja o QR Code.
4. No painel do Asaas sandbox, simule pagamento.
5. Confira que o status do plantão está `agendado` e o pagamento aparece como recebido.
6. Após check-out + 24h, o worker transfere. Em teste, ajuste `contestacao_ate` no banco isolado e veja a Wallet ID sandbox receber.
7. Teste estorno: cancele um plantão > 24h antes do início.

---

## 10.1 Implementado em 2026-07-27

- Migration com `pagamentos`, `webhooks_asaas`, RLS, idempotência, contestação e reserva atômica de repasses.
- Provider Asaas v3 com timeout, retentativa apenas em leituras seguras, customer sob demanda, Pix,
  boleto/cartão hospedado, estorno e transferência conciliada por referência externa.
- Webhook público protegido por token e tabela de eventos idempotentes, sem armazenar payload bruto sensível.
- Estorno automático para cancelamento com mais de 24h e análise manual abaixo desse prazo.
- Tela responsiva e acessível de pagamento com Pix copia-e-cola, QR Code, links hospedados e separação
  visual entre pagamento recebido e repasse liberado.
- Confirmação pós-check-in persistida e exibida separadamente do recebimento e do repasse.
- 14 testes iniciais de contratos, provider, regras, rotas e componentes.
- Smoke local validando a transição `agendado → em_andamento`, a confirmação idempotente após o
  check-in e a sincronização quando o pagamento chega a `CONFIRMED`.
- Leituras de pagamento e ownership migrados para o JWT real dos participantes sob RLS.
- Comandos de criação, conclusão, falha e estorno limitados a RPCs `service_role` de escopo mínimo;
  valores e identidade da família são novamente derivados/validados no banco.
- Processamento administrativo isolado no serviço exclusivo do webhook, depois da verificação do
  token; o serviço das rotas autenticadas não possui cliente administrativo.
- Smoke local passou a executar os comandos mínimos reais, além de confirmar que família e
  profissional alocado consultam o mesmo pagamento sob RLS.
- Migration `20260728180000_motor_taxas_por_selo.sql` resolve a configuração vigente no banco,
  registra selo, percentual e política no plantão e replica o snapshot para a cobrança.
- Triggers impedem que mudanças posteriores de status ou tentativas de atualização do pagamento
  reescrevam os valores históricos; usuários autenticados só podem ler configurações ativas.
- Telas de plantão, pagamento e extrato exibem percentual e selo aplicados.
- Smoke local cobre seleção por Selo Prata, RLS da tabela de taxas e imutabilidade do pagamento;
  suíte completa com 263 testes (54 shared, 137 backend e 72 frontend).
- Playwright móvel cobre a cobrança Pix pendente, QR Code/copia-e-cola, confirmação financeira após
  o check-in e estado `CONFIRMED` liberando a avaliação. A cobrança local é uma fixture da fronteira
  externa; geração e webhook reais ainda exigem as credenciais do sandbox Asaas.

## 11. Links úteis

- [Integrações: Asaas](../12-integracoes-externas.md#2-asaas--gateway-de-pagamento)
- [Regras §8](../02-regras-de-negocio.md#8-pagamento-e-financeiro)
- [Banco §4.11](../08-banco-de-dados.md#411-pagamentos)
- [Asaas: repasse futuro sem split](https://docs.asaas.com/docs/duvidas-frequentes-split)
- [Asaas: transferência para Wallet](https://docs.asaas.com/reference/transferir-para-conta-asaas)

---

Versão: 1.6 | Última atualização: 2026-07-29
