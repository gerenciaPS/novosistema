# Módulo 09 — Financeiro

> Status: 🟡 Pronto tecnicamente — validação da dona do produto pendente
> Última atualização: 2026-07-29

---

## 1. Objetivo

Oferecer a cada perfil um painel financeiro consolidado: família vê gastos; profissional vê ganhos
detalhados. Aplicar e auditar a política versionada de taxa por nível de selo.

---

## 2. Regras de negócio aplicáveis

Ver [02-regras-de-negocio.md §8](../02-regras-de-negocio.md#8-pagamento-e-financeiro).

- Família: total mensal, plantões pagos, estornos e cobranças pendentes.
- Profissional: bruto, taxa, líquido, total semana/mês, transferências confirmadas.
- Motor por selo ativo; a configuração vigente usa 15% em todos os níveis até aprovação comercial.

---

## 3. Modelo de dados

As consultas agregam `pagamentos` e `plantoes`. A migration
`20260727113000_financeiro_taxas.sql` cria a tabela versionada e a migration
`20260728180000_motor_taxas_por_selo.sql` ativa a resolução e o snapshot.

Tabela auxiliar para taxa versionada:

```sql
CREATE TABLE taxas_plataforma (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  selo VARCHAR(10) NOT NULL CHECK (selo IN ('sem_selo','bronze','prata','ouro')),
  percentual NUMERIC(5,4) NOT NULL CHECK (percentual BETWEEN 0 AND 1),
  ativa BOOLEAN NOT NULL DEFAULT FALSE,
  vigente_de DATE NOT NULL,
  vigente_ate DATE,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO taxas_plataforma (selo, percentual, ativa, vigente_de) VALUES
  ('sem_selo', 0.15, TRUE, CURRENT_DATE),
  ('bronze',   0.15, TRUE, CURRENT_DATE),
  ('prata',    0.15, TRUE, CURRENT_DATE),
  ('ouro',     0.15, TRUE, CURRENT_DATE);
```

O Módulo 9 não recalcula taxas: usa os valores imutáveis gravados em cada pagamento. Uma futura
política diferenciada cria novas vigências; não altera linhas históricas.

---

## 4. Endpoints REST

| Método | Rota                                              | Descrição                    |
| ------ | ------------------------------------------------- | ---------------------------- |
| GET    | `/api/v1/financeiro/familia/resumo?mes=YYYY-MM`   | Resumo mensal família        |
| GET    | `/api/v1/financeiro/familia/extrato?mes=...`      | Lista de pagamentos no mês   |
| GET    | `/api/v1/financeiro/profissional/resumo?mes=...`  | Resumo de ganhos             |
| GET    | `/api/v1/financeiro/profissional/extrato?mes=...` | Lista de plantões + valores  |
| GET    | `/api/v1/financeiro/profissional/projecao-semana` | Plantões agendados na semana |

---

## 5. Telas e componentes

| Rota                       | Página                                                                        |
| -------------------------- | ----------------------------------------------------------------------------- |
| `/financeiro`              | Roteia para `/financeiro/familia` ou `/financeiro/profissional` conforme tipo |
| `/financeiro/familia`      | `FinanceiroPage` (cards + extrato familiar)                                   |
| `/financeiro/profissional` | `FinanceiroPage` (ganhos + projeção + extrato profissional)                   |

Componentes:

- `FinancialSummaryCards` para os indicadores do mês.
- `FinancialStatement` com itens clicáveis e estado vazio orientativo.
- seletor mensal nativo, acessível e compatível com mobile.
- exportação CSV em UTF-8 e formato amigável a planilhas brasileiras.

---

## 6. Casos de uso

### Caso 1: Família vê extrato mensal

1. `/financeiro/familia?mes=2026-06`.
2. Vê:
   - Total: R$ 1.600,00.
   - Plantões: 8.
   - Estornos: R$ 200,00 (1 plantão cancelado).
   - Pendências: R$ 200,00 (1 cobrança aguardando pagamento).
3. Lista de plantões clicáveis para detalhe.

### Caso 2: Profissional vê ganhos

1. `/financeiro/profissional?mes=2026-06`.
2. Vê:
   - Bruto: R$ 2.000,00.
   - Taxa retida: R$ 300,00 (15%).
   - Líquido: R$ 1.700,00.
   - Transferências confirmadas: R$ 1.530,00 (algumas ainda em janela de 24h).
   - Próximos plantões agendados: 2 (R$ 400).

---

## 7. Testes

- Contratos: mês válido e totais não negativos.
- Unit: agregações de família/profissional, virada do ano e projeção semanal.
- Rotas: token do usuário, mês validado e rejeição de entrada inválida.
- Frontend: renderização do painel familiar, extrato clicável e geração do CSV.

---

## 8. Decisões técnicas

| Decisão                              | Por quê                                                                  |
| ------------------------------------ | ------------------------------------------------------------------------ |
| Sem cache pesado (queries diretas)   | Volume baixo no MVP; otimizar se necessário                              |
| Taxa dinâmica como tabela versionada | Histórico preservado quando taxa mudar                                   |
| Consultas com token do usuário       | RLS e filtro explícito de titularidade protegem os dados em duas camadas |
| Comparação por segunda query mensal  | Reaproveita endpoint protegido sem duplicar contrato ou ampliar backend  |
| Sem biblioteca de gráficos no MVP    | Cards, comparação e extrato entregam o critério sem aumentar o bundle    |
| Mês baseado no início do plantão     | Mantém o extrato estável e conciliável com `plantoes`                    |

---

## 9. Pendências

- [x] Ativar motor versionado por selo com snapshot histórico.
- [ ] Aprovar percentuais comerciais diferentes por nível.
- [ ] Antecipação de recebíveis para profissional.
- [ ] Relatórios fiscais (PDF) — futuro.
- [ ] Multi-paciente (visão consolidada quando módulo Empresa entrar).
- [x] Comparação com o mês anterior.
- [ ] Paginação quando o volume justificar.
- [x] Validação integrada com a migration aplicada no Supabase local.

---

## 10. Como validar manualmente

1. Tenha alguns plantões pagos e ao menos um estorno.
2. Como família, vá em `/financeiro/familia` e selecione o mês corrente.
3. Confira os números com os pagamentos dos mesmos plantões.
4. Exporte CSV e abra em planilha.
5. Logue como profissional e veja a versão dele em `/financeiro/profissional`.
6. Navegue para o mês anterior; confira que os valores estão corretos.
7. Volte ao mês atual e confira a diferença absoluta, o percentual e o mês usado como referência.

## 10.1 Implementado em 2026-07-27

- Contratos compartilhados para resumos, extrato e projeção.
- Cinco endpoints autenticados usando o cliente Supabase do próprio usuário, com RLS e ownership.
- Agregações de pagamentos, estornos, pendências, bruto, taxa, líquido e transferências.
- Projeção profissional dos próximos sete dias.
- Painel responsivo por perfil, navegação mensal, comparação com o mês anterior, extrato clicável
  e exportação CSV.
- Comparação usa gasto pago para família e valor líquido para profissional; trata redução,
  igualdade, ausência de base e virada de dezembro para janeiro.
- 13 testes iniciais para o módulo financeiro.
- Smoke local confirmando resumo e extrato da família e resumo líquido do profissional sobre o
  mesmo plantão pago, com autenticação e RLS reais.
- Extrato profissional mostra percentual e selo; plantão e pagamento preservam a configuração
  aplicada mesmo após mudanças futuras de vigência.
- Suíte completa com 263 testes (54 shared, 137 backend e 72 frontend), smoke, lint, typecheck e
  builds aprovados.

---

## 11. Links úteis

- [Regras §8](../02-regras-de-negocio.md#8-pagamento-e-financeiro)
- [Pagamentos](./08-pagamentos.md)
- [Banco §4.15](../08-banco-de-dados.md#415-pagamentos)

---

Versão: 1.6 | Última atualização: 2026-07-29
