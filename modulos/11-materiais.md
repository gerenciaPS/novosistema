# Módulo 11 — Materiais e abastecimento

> Status: 🟡 Pronto tecnicamente — validação da dona do produto pendente
> Última atualização: 2026-07-29

---

## 1. Objetivo

Permitir que a família controle o inventário de materiais do paciente (fraldas, luvas, medicamentos, equipamentos), com cálculo automático de consumo cruzado com o prontuário e alertas de reposição e validade.

---

## 2. Regras de negócio aplicáveis

Ver [02-regras-de-negocio.md §10](../02-regras-de-negocio.md#10-materiais-e-abastecimento).

- Campos: nome, categoria, quantidade, unidade, data compra, validade, foto, observações.
- Cálculo automático de consumo cruzando com prontuário (ex: "usou 2 fraldas").
- Alertas: 7 dias antes do estoque acabar, estoque crítico (< 3 dias), validade < 30 dias.
- Estimativa de gastos mensais por categoria.
- Lembrete recorrente de recompra somente por opt-in; o sistema avisa e nunca realiza a compra.

---

## 3. Modelo de dados

```sql
CREATE TABLE materiais (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  paciente_id UUID NOT NULL REFERENCES pacientes(id) ON DELETE CASCADE,
  nome VARCHAR(200) NOT NULL,
  categoria VARCHAR(50) NOT NULL,           -- fralda, luva, medicamento, equipamento, gaze, sonda
  quantidade NUMERIC(10,2) NOT NULL,
  unidade VARCHAR(20) NOT NULL,             -- unidade, caixa, par, ml
  preco_unitario NUMERIC(10,2),
  data_compra DATE NOT NULL,
  validade DATE,
  foto_url TEXT,
  recompra_intervalo_dias SMALLINT,
  proxima_recompra_em DATE,
  observacoes TEXT,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  deletado_em TIMESTAMPTZ
);

CREATE TABLE consumos_material (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  material_id UUID NOT NULL REFERENCES materiais(id) ON DELETE CASCADE,
  plantao_id UUID REFERENCES plantoes(id),
  profissional_id UUID REFERENCES usuarios(id),
  quantidade_consumida NUMERIC(10,2) NOT NULL,
  registrado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE alertas_materiais (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  material_id UUID NOT NULL REFERENCES materiais(id),
  tipo VARCHAR(30) NOT NULL CHECK (tipo IN ('estoque_baixo','estoque_critico','validade_proxima')),
  disparado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  visualizado_em TIMESTAMPTZ
);

-- RLS: família só vê materiais dos próprios pacientes
ALTER TABLE materiais ENABLE ROW LEVEL SECURITY;
CREATE POLICY materiais_familia ON materiais
  FOR ALL USING (EXISTS (
    SELECT 1 FROM pacientes WHERE pacientes.id = materiais.paciente_id AND pacientes.familia_id = auth.uid()
  ));
```

---

## 4. Endpoints REST

| Método | Rota                                        | Descrição                                        |
| ------ | ------------------------------------------- | ------------------------------------------------ |
| POST   | `/api/v1/pacientes/:id/materiais`           | Cadastra material                                |
| GET    | `/api/v1/pacientes/:id/materiais`           | Lista materiais do paciente                      |
| PATCH  | `/api/v1/materiais/:id`                     | Atualiza                                         |
| DELETE | `/api/v1/materiais/:id`                     | Soft delete                                      |
| POST   | `/api/v1/materiais/:id/foto/upload-url`     | Gera ticket assinado para foto privada           |
| POST   | `/api/v1/materiais/:id/foto/confirmar`      | Valida o objeto enviado e associa a foto         |
| DELETE | `/api/v1/materiais/:id/foto`                | Remove a foto e sua referência                   |
| POST   | `/api/v1/materiais/:id/consumir`            | Registra consumo (profissional, durante plantão) |
| GET    | `/api/v1/pacientes/:id/materiais/relatorio` | Estimativa de gastos por categoria/mês           |
| GET    | `/api/v1/pacientes/:id/alertas-materiais`   | Lista alertas ativos                             |

---

## 5. Telas e componentes

| Rota                       | Página                                          |
| -------------------------- | ----------------------------------------------- |
| `/pacientes/:id/materiais` | `MateriaisPage` (CRUD, alertas e resumo mensal) |
| `/plantoes/:id/prontuario` | `MaterialConsumptionPanel` durante o plantão    |

Componentes:

- `CardMaterial` (com indicador visual de estoque baixo/validade).
- `MaterialPhotoManager` (inclusão, troca e remoção da foto privada).
- `BotaoRegistrarConsumo` (acionado no prontuário também).
- `GraficoGastosMensais`.

---

## 6. Casos de uso

### Caso 1: Família cadastra fralda

1. `/pacientes/X/materiais/novo`. Preenche: "Fralda geriátrica G", 40 unidades, validade 2027-01-01.
2. Salva. Aparece na lista.

### Caso 2: Profissional registra consumo durante plantão

1. No prontuário Tipo 2, seleciona "usou 2 fraldas".
2. Sistema cria registro em `consumos_material`.
3. Quantidade restante atualiza.

### Caso 3: Alerta de estoque

1. Sistema (cron diário) calcula consumo médio + estoque restante.
2. Se < 7 dias, cria registro em `alertas_materiais` tipo `estoque_baixo`.
3. Família recebe push (módulo 11).

---

## 7. Testes

- Contratos: datas reais, validade posterior à compra e atualização não vazia.
- Unit: cálculo de consumo médio, saldo, dias restantes e alertas.
- Rotas: cadastro e consumo validados com token do próprio usuário.
- Frontend: registro de consumo vinculado ao plantão.
- Frontend: exibição, envio, remoção e recusa preventiva de formato inseguro da foto.
- Frontend: configuração explícita do intervalo e da próxima data do lembrete de recompra.
- Suíte automatizada: 263 testes (54 shared, 137 backend e 72 frontend).
- Smoke local: criação, listagem, foto privada, lembrete recorrente, relatório, atualização e soft
  delete com autenticação e RLS reais.
- Playwright móvel: família cadastra dez unidades com preço e lembrete, profissional consome oito
  unidades no prontuário após o check-in, e a família visualiza saldo dois, relatório de R$ 125,00 e
  alerta de estoque crítico; o cenário passa no Axe e remove todos os dados ao final.

---

## 8. Decisões técnicas

| Decisão                                            | Por quê                                                                                     |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `consumos_material` separada de `materiais`        | Histórico imutável; quantidade atual é derivada                                             |
| Alertas em tabela própria                          | Permite controle de visualização e re-disparo                                               |
| Cálculo em cron diário                             | Suficiente para o caso de uso; sem necessidade de real-time                                 |
| Consumo por RPC com bloqueio de linha              | Impede saldo negativo em registros concorrentes                                             |
| Quantidade comprada preservada                     | Saldo e médias permanecem auditáveis pelo histórico                                         |
| Bucket privado `fotos-materiais`                   | Impede exposição pública de imagens ligadas ao paciente                                     |
| Upload em duas etapas com URL assinada             | O arquivo não atravessa o backend e só é associado após validação                           |
| Metadados conferidos no Storage pela RPC           | MIME, tamanho, pasta da família e material de destino não dependem da declaração do cliente |
| Leitura profissional condicionada ao plantão ativo | A família mantém acesso e o cuidador só visualiza enquanto está alocado e em atendimento    |
| Recompra exige intervalo e próxima data            | Evita recorrências incompletas ou implícitas                                                |
| RPC interna avança todas as datas vencidas         | Uma execução tardia não dispara vários lembretes atrasados                                  |
| Mensagem sem nome do material                      | O email/push não revela medicamento ou informação potencialmente clínica                    |
| Nenhuma compra automática                          | Mantém decisão e pagamento sob controle da família                                          |

---

## 9. Pendências

- [x] Compras recorrentes com lembrete automático opt-in, sem efetuar compras.
- [ ] Integração com farmácias / e-commerce (futuro).
- [ ] Receita médica digital (futuro).
- [x] Upload opcional de foto do material em bucket privado.
- [x] Notificação push dos alertas integrada no Módulo 12.
- [x] Migration aplicada e fluxo principal validado no Supabase local.

---

## 10. Como validar manualmente

1. Cadastre material "Fralda G" com 40 unidades.
2. Durante um plantão, registre consumo de 2 fraldas.
3. Confira na tela que sobram 38.
4. Force alguns consumos (ou ajuste data no banco) para simular estoque baixo.
5. Confira que o alerta aparece na tela e (módulo 11) que recebeu notificação.
6. Adicione uma foto JPEG, PNG ou WebP de até 5 MB e confirme a miniatura.
7. Troque e remova a foto; confirme que nenhum objeto antigo permanece no bucket privado.
8. Sem plantão em andamento, tente acessar o objeto com a sessão de outro profissional e confirme a negativa por RLS.
9. Ative o lembrete recorrente, informe 30 dias e uma próxima data.
10. Execute o worker na data programada; confirme uma notificação e o avanço da próxima data.
11. Repita o worker no mesmo dia e confirme que não há novo lembrete.

## 10.1 Implementado em 2026-07-27

- Migration `20260727150000_materiais.sql` com inventário, consumos, alertas, índices, RLS e RPC atômica.
- CRUD da família via cliente autenticado, com soft delete e proteção contra redução abaixo do consumo.
- Consumo registrado pelo profissional exclusivamente durante o plantão alocado em andamento.
- Saldo, consumo médio e dias restantes derivados do histórico imutável.
- Alertas de estoque baixo, crítico e validade calculados na leitura e persistidos pelo worker diário.
- Relatório mensal de compras por categoria, inventário responsivo e painel de consumo no prontuário.
- Flag `MATERIAIS_WORKER_ENABLED`, desligada por padrão em desenvolvimento.
- Migration `20260727200000_corrigir_exclusao_material.sql` com RPC de soft delete protegida por
  ownership, mantendo materiais apagados invisíveis pelo RLS.
- Smoke reproduzível por `pnpm smoke:local`, com remoção automática dos dados sintéticos.
- Migration `20260728090000_fotos_materiais.sql` com bucket privado, políticas de Storage e RPCs
  de confirmação/remoção protegidas por ownership e validação dos metadados reais do objeto.
- API e `MaterialPhotoManager` com upload direto por ticket assinado, URL temporária de leitura,
  troca e remoção sem tornar o bucket público.
- Smoke `foto_material_privada_rls`, incluindo a negativa de leitura por profissional sem plantão
  ativo.
- Migration `20260728110000_lembretes_recompra.sql` com intervalo/dia vinculados por constraint,
  índice de pendências e RPC interna idempotente que avança a agenda.
- Formulário e cards exibem a recorrência escolhida e informam que nenhuma compra será automática.
- Smoke `lembrete_recompra_idempotente`, incluindo bloqueio do RPC para usuário autenticado comum,
  geração única e avanço de 1 para 31 de julho no cenário sintético.

---

## 11. Links úteis

- [Regras §10](../02-regras-de-negocio.md#10-materiais-e-abastecimento)
- [Banco §4.10](../08-banco-de-dados.md#410-materiais-e-consumos_material)

---

Versão: 1.7 | Última atualização: 2026-07-29
