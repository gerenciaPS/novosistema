# Módulo 10 — Avaliações, Score e Selo Presença

> Status: 🟡 Pronto tecnicamente — fluxo familiar Playwright aprovado; validação da dona pendente
> Última atualização: 2026-07-29

---

## 1. Objetivo

Permitir avaliação bidirecional após pagamento confirmado, calcular automaticamente o score do profissional e atribuir o Selo Presença (bronze/prata/ouro) conforme critérios objetivos.

---

## 2. Regras de negócio aplicáveis

Ver [02-regras-de-negocio.md §9](../02-regras-de-negocio.md#9-avaliações-score-e-selo-presença).

- Avaliação obrigatória após pagamento confirmado.
- Bidirecional: família avalia profissional; profissional avalia família.
- Uma por par por plantão.
- Nota 0-5 com 1 casa decimal + comentário opcional (público e privado).
- Score = 60% média + 20% conclusão + 10% tempo de resposta + 10% consistência.
- Selo: bronze (4.0+ / 10 av / 20 plantões / 85% / max 3 cancel), prata (4.5 / 30 / 50 / 90% / 2), ouro (4.8 / 50 / 100 / 95% / 1).

---

## 3. Modelo de dados

```sql
CREATE TABLE avaliacoes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plantao_id UUID NOT NULL REFERENCES plantoes(id),
  avaliador_id UUID NOT NULL REFERENCES usuarios(id),
  avaliado_id UUID NOT NULL REFERENCES usuarios(id),
  tipo VARCHAR(30) NOT NULL CHECK (tipo IN ('familia_para_profissional','profissional_para_familia')),
  nota NUMERIC(2,1) NOT NULL CHECK (nota >= 0 AND nota <= 5),
  comentario_publico TEXT,
  comentario_privado TEXT,
  resposta_profissional TEXT CHECK (char_length(resposta_profissional) BETWEEN 2 AND 1000),
  respondida_em TIMESTAMPTZ,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(plantao_id, avaliador_id, avaliado_id)
);

-- Colunas calculadas em perfis_profissional (atualizadas por eventos e reconciliadas pelo worker)
ALTER TABLE perfis_profissional ADD COLUMN media_notas NUMERIC(3,2);
ALTER TABLE perfis_profissional ADD COLUMN taxa_conclusao NUMERIC(4,3);
ALTER TABLE perfis_profissional ADD COLUMN tempo_medio_resposta_min INT;
ALTER TABLE perfis_profissional ADD COLUMN consistencia NUMERIC(3,2);
ALTER TABLE perfis_profissional ADD COLUMN total_cancelamentos INT DEFAULT 0;
-- score e selo_presenca já existem
```

---

## 4. Endpoints REST

| Método | Rota                                   | Descrição                                                              |
| ------ | -------------------------------------- | ---------------------------------------------------------------------- |
| POST   | `/api/v1/plantoes/:id/avaliar`         | Cria avaliação                                                         |
| GET    | `/api/v1/profissionais/:id/avaliacoes` | Lista avaliações públicas                                              |
| GET    | `/api/v1/profissionais/:id/score`      | Score atual + selo                                                     |
| GET    | `/api/v1/avaliacoes/recebidas`         | Avaliações recebidas, incluindo comentário privado do próprio avaliado |
| POST   | `/api/v1/avaliacoes/:id/responder`     | Registra a resposta pública e imutável do profissional avaliado        |

A avaliação, a finalização/cancelamento do plantão e a resposta a convites recalculam score e selo
na mesma transação. Quando `REPUTACAO_WORKER_ENABLED=true`, o worker repete o cálculo a cada seis
horas como reconciliação de segurança.

---

## 5. Telas e componentes

| Rota                          | Página                                                                    |
| ----------------------------- | ------------------------------------------------------------------------- |
| `/plantoes/:id/avaliar`       | `AvaliarPlantaoPage` pós-plantão                                          |
| `/avaliacoes`                 | notas e comentários públicos/privados recebidos pelo usuário autenticado  |
| `/profissionais/:id` (perfil) | exibe `ProfessionalReputationSection`, `SeloBadge` e comentários públicos |

Componentes:

- `ScoreStars` (com 1 casa decimal).
- `SeloBadge` (bronze/prata/ouro com ícone).
- formulário acessível com nota decimal e campos público/privado.
- `ProfessionalReviewReply`, para publicar uma resposta única ou exibir a resposta já registrada.

---

## 6. Casos de uso

### Caso 1: Família avalia após pagamento

1. Pagamento confirmado → notificação push.
2. Família clica → `/plantoes/:id/avaliar`.
3. Atribui nota, escreve comentários, submete.
4. A mesma transação recalcula o score do profissional.

### Caso 2: Profissional sobe de bronze para prata

1. Profissional atinge: score ≥ 4.5, 30+ avaliações, 50+ plantões, 90%+ conclusão, ≤ 2 cancelamentos.
2. O evento que completou o último critério atualiza `selo_presenca = 'prata'`.
3. Profissional recebe notificação "Parabéns, você é Prata".

### Caso 3: Profissional responde a um comentário público

1. O profissional abre as avaliações recebidas.
2. Em uma avaliação pública feita pela família, registra uma resposta de 2 a 1.000 caracteres.
3. A resposta passa a aparecer na avaliação recebida e no perfil público do profissional.
4. A resposta não pode ser editada nem substituída; uma nova tentativa é recusada.

---

## 7. Testes

- Contratos: precisão da nota, limites de comentários e limites dos indicadores.
- Unit: fórmula de score, normalização do tempo e matriz de selos.
- Rotas: token do próprio usuário, entrada válida e rejeição de nota inválida.
- Frontend: envio do formulário, exibição de selo/comentário público, resposta do profissional e
  consulta segura das avaliações recebidas nos estados de sucesso, vazio, erro e sessão ausente.
- Integração: autoria exclusiva do profissional avaliado, resposta única, visibilidade pública e
  preservação do comentário privado.

---

## 8. Decisões técnicas

| Decisão                                          | Por quê                                                                      |
| ------------------------------------------------ | ---------------------------------------------------------------------------- |
| Fórmula autoritativa no banco                    | Eventos e worker periódico produzem exatamente o mesmo score                 |
| Recálculo imediato + reconciliação a cada 6h     | A interface não fica obsoleta e o worker corrige eventual deriva operacional |
| `UNIQUE` em (plantao, avaliador, avaliado)       | Garante uma avaliação por par                                                |
| Comentário público + privado                     | Privado fica disponível só para o avaliado (e admin)                         |
| Tabela sem `SELECT` autenticado                  | Evita vazamento de comentário privado por política apenas em nível de linha  |
| Tempo de resposta normalizado entre 15 min e 24h | 5 pontos até 15 min, queda linear e 0 após 24h                               |
| Cancelamento atribuído por `cancelado_por`       | Cancelamento da família não reduz o score profissional                       |
| Resposta única e imutável                        | Preserva a integridade da conversa pública e evita histórico ambíguo         |
| RPC autenticada com bloqueio de linha            | Garante autoria e impede duas respostas simultâneas                          |

---

## 9. Pendências

- [x] Resposta do profissional ao comentário público.
- [ ] Moderação manual de comentários ofensivos (depende de admin futuro).
- [x] Recálculo em tempo real, orientado a eventos.
- [x] Tela própria para o usuário consultar os comentários privados recebidos.
- [x] Validação integrada após aplicar a migration no Supabase local.

---

## 10. Como validar manualmente

1. Conclua um ciclo de plantão completo até pagamento confirmado.
2. Como família, receba notificação para avaliar.
3. Atribua nota 4.5, comentário público "Excelente cuidado".
4. Como profissional, avalie a família.
5. Consulte o perfil imediatamente após o envio e veja o score atualizado.
6. Opcionalmente, ative `REPUTACAO_WORKER_ENABLED=true` e confirme que a reconciliação preserva o
   mesmo resultado.
7. Confira o selo (bronze provavelmente, com poucos plantões).

## 10.1 Implementado em 2026-07-27

- Migration com avaliação bidirecional, unicidade, RPC atômica e separação rigorosa entre público e privado.
- Avaliação liberada somente para participante, após plantão finalizado e pagamento recebido/confirmado.
- Função protegida no banco com score ponderado, consistência, conclusão, resposta e cancelamento
  atribuído.
- Triggers recalculam a reputação após avaliação, mudança relevante do plantão ou resposta ao
  convite; o worker periódico usa a mesma função apenas para reconciliação.
- Selo bronze, prata ou ouro aplicado somente quando todos os critérios mínimos são atendidos.
- Formulário pós-plantão e reputação integrada aos cards e ao perfil profissional.
- Suíte automatizada total com 263 testes (54 shared, 137 backend e 72 frontend).
- Smoke local confirmando avaliação após plantão pago/finalizado, listagem pública, recebimento
  privado, consulta do score e bloqueio de duplicidade.
- Tela autenticada `/avaliacoes`, disponível para família e todas as categorias assistenciais,
  com acesso pela navegação principal e separação visual entre comentários públicos e privados.
- Migration `20260728200000_resposta_profissional_avaliacao.sql`, RPC atômica e contrato REST para
  resposta pública exclusiva do profissional avaliado.
- Resposta exibida na avaliação recebida e no perfil público, sem expor o comentário privado e sem
  permitir edição ou uma segunda resposta.
- Smoke local cobre autoria, imutabilidade, data da resposta e separação público/privado.
- Migration `20260728210000_reputacao_tempo_real.sql`, recálculo imediato confirmado pelo smoke e
  função interna inacessível a usuários autenticados.
- Playwright móvel conclui o plantão pago, envia nota decimal 4,8 e comentários público/privado pela
  conta familiar e confirma no banco autoria, tipo e separação dos dois comentários.

---

## 11. Links úteis

- [Regras §9](../02-regras-de-negocio.md#9-avaliações-score-e-selo-presença)
- [Banco §4.9](../08-banco-de-dados.md#49-avaliacoes)

---

Versão: 1.7 | Última atualização: 2026-07-29
