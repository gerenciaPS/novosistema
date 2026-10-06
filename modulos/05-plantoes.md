# Módulo 05 — Plantões + notificações básicas

> Status: 🟡 Pronto tecnicamente — validação da dona do produto pendente
> Última atualização: 2026-07-29

---

## 1. Objetivo

O coração do sistema. Permite que a família crie plantões por convite direto ou demanda aberta, receba manifestações de interesse, escolha o profissional final, negocie valores e acompanhe o ciclo de vida do plantão.

---

## 2. Regras de negócio aplicáveis

Ver [02-regras-de-negocio.md §5 e §7](../02-regras-de-negocio.md#5-plantão-objeto-central).

- Duração máxima 24h. Acima de 12h dispara alerta trabalhista e exige aceite.
- 4 modos: inteligente, livre, rápida, customizada.
- Convite direto vai para um profissional específico.
- Demanda aberta vai para múltiplos profissionais e gera manifestações de interesse.
- "Tenho interesse" não confirma plantão.
- Quando houver múltiplos interessados, a família escolhe o profissional final.
- Negociação: máximo 3 rodadas; piso 70% do valor base.
- Se a família aceitar o valor base do profissional, não existe negociação.
- Taxa plataforma 15% fixa no MVP.
- Notificações básicas precisam cobrir convite enviado, interesse manifestado, seleção pela família e confirmação ao profissional.

Estados oficiais:

```text
vago
  → convite_enviado
  → interesse_manifestado
  → família seleciona profissional
  → agendado
  → em_andamento
  → finalizado
```

---

## 3. Modelo de dados

```sql
CREATE TABLE plantoes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  familia_id UUID NOT NULL REFERENCES usuarios(id),
  paciente_id UUID NOT NULL REFERENCES pacientes(id),
  profissional_id UUID REFERENCES usuarios(id),
  tipo_solicitacao VARCHAR(20) NOT NULL CHECK (tipo_solicitacao IN ('convite_direto','demanda_aberta')),
  modo_escala VARCHAR(20) NOT NULL CHECK (modo_escala IN ('inteligente','livre','rapida','customizada')),
  status VARCHAR(30) NOT NULL CHECK (status IN (
    'vago',
    'convite_enviado',
    'interesse_manifestado',
    'em_negociacao',
    'agendado',
    'em_andamento',
    'finalizado',
    'cancelado',
    'recusado',
    'expirado',
    'sem_acordo'
  )),
  inicio TIMESTAMPTZ NOT NULL,
  fim TIMESTAMPTZ NOT NULL,
  duracao_horas NUMERIC(4,2) GENERATED ALWAYS AS (EXTRACT(EPOCH FROM (fim - inicio)) / 3600) STORED,
  valor_bruto NUMERIC(10,2) NOT NULL,
  taxa_plataforma NUMERIC(10,2) NOT NULL,
  valor_liquido NUMERIC(10,2) NOT NULL,
  alerta_trabalhista BOOLEAN NOT NULL DEFAULT FALSE,
  aceite_risco_id UUID REFERENCES aceites_risco_trabalhista(id),
  asaas_cobranca_id VARCHAR(100),
  asaas_external_reference VARCHAR(100) UNIQUE,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  deletado_em TIMESTAMPTZ,
  CONSTRAINT fim_apos_inicio CHECK (fim > inicio),
  CONSTRAINT duracao_max CHECK (EXTRACT(EPOCH FROM (fim - inicio)) / 3600 <= 24)
);

CREATE TABLE convites_plantao (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plantao_id UUID NOT NULL REFERENCES plantoes(id) ON DELETE CASCADE,
  profissional_id UUID NOT NULL REFERENCES usuarios(id),
  status VARCHAR(20) NOT NULL CHECK (status IN ('enviado','visualizado','aceito','recusado','expirado')),
  enviado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  visualizado_em TIMESTAMPTZ,
  respondido_em TIMESTAMPTZ,
  expira_em TIMESTAMPTZ,
  UNIQUE(plantao_id, profissional_id)
);

CREATE TABLE interesses_plantao (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plantao_id UUID NOT NULL REFERENCES plantoes(id) ON DELETE CASCADE,
  profissional_id UUID NOT NULL REFERENCES usuarios(id),
  status VARCHAR(20) NOT NULL CHECK (status IN ('manifestado','selecionado','nao_selecionado','cancelado')),
  mensagem TEXT,
  manifestado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  respondido_em TIMESTAMPTZ,
  UNIQUE(plantao_id, profissional_id)
);

CREATE TABLE negociacoes_plantao (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plantao_id UUID NOT NULL REFERENCES plantoes(id) ON DELETE CASCADE,
  rodada INT NOT NULL CHECK (rodada BETWEEN 1 AND 3),
  proponente VARCHAR(15) NOT NULL CHECK (proponente IN ('familia','profissional')),
  valor_proposto NUMERIC(10,2) NOT NULL,
  observacoes TEXT,
  status VARCHAR(20) NOT NULL CHECK (status IN ('proposta','aceita','recusada','contraproposta')),
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(plantao_id, rodada, proponente)
);

CREATE TABLE solicitacoes_reagendamento_plantao (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plantao_id UUID NOT NULL REFERENCES plantoes(id) ON DELETE CASCADE,
  solicitado_por UUID NOT NULL REFERENCES usuarios(id),
  inicio_proposto TIMESTAMPTZ NOT NULL,
  fim_proposto TIMESTAMPTZ NOT NULL,
  status VARCHAR(20) NOT NULL CHECK (status IN ('pendente','aceita','recusada','expirada')),
  respondido_por UUID REFERENCES usuarios(id),
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  respondido_em TIMESTAMPTZ
);

CREATE TABLE series_plantoes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plantao_base_id UUID NOT NULL REFERENCES plantoes(id),
  familia_id UUID NOT NULL REFERENCES usuarios(id),
  profissional_id UUID NOT NULL REFERENCES usuarios(id),
  intervalo_dias SMALLINT NOT NULL CHECK (intervalo_dias IN (7,14,28)),
  total_ocorrencias SMALLINT NOT NULL CHECK (total_ocorrencias BETWEEN 2 AND 12),
  status VARCHAR(20) NOT NULL CHECK (status IN ('pendente','ativa','recusada','expirada')),
  solicitado_por UUID NOT NULL REFERENCES usuarios(id),
  respondido_por UUID REFERENCES usuarios(id),
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  respondido_em TIMESTAMPTZ
);
```

---

## 4. Endpoints REST

| Método | Rota                                                         | Descrição                           |
| ------ | ------------------------------------------------------------ | ----------------------------------- |
| POST   | `/api/v1/plantoes`                                           | Cria plantão                        |
| GET    | `/api/v1/plantoes`                                           | Lista plantões                      |
| GET    | `/api/v1/plantoes/:id`                                       | Detalhe                             |
| PATCH  | `/api/v1/plantoes/:id/cancelar`                              | Cancela demanda inteira             |
| POST   | `/api/v1/plantoes/:id/convidar/:profissionalId`              | Envia convite direto                |
| POST   | `/api/v1/plantoes/:id/manifestar-interesse`                  | Profissional manifesta interesse    |
| GET    | `/api/v1/plantoes/:id/interessados`                          | Família lista interessados          |
| POST   | `/api/v1/plantoes/:id/selecionar/:profissionalId`            | Família seleciona profissional      |
| POST   | `/api/v1/plantoes/:id/aceitar`                               | Profissional aceita convite         |
| POST   | `/api/v1/plantoes/:id/recusar`                               | Profissional recusa convite         |
| POST   | `/api/v1/plantoes/:id/negociar`                              | Registra proposta/contraproposta    |
| GET    | `/api/v1/plantoes/:id/negociacoes`                           | Lista histórico da negociação       |
| POST   | `/api/v1/plantoes/:id/negociacoes/:negociacaoId/aceitar`     | Aceita e trava o valor negociado    |
| POST   | `/api/v1/plantoes/:id/negociacoes/:negociacaoId/recusar`     | Recusa a proposta pendente          |
| POST   | `/api/v1/plantoes/:id/aceitar-risco`                         | Família aceita alerta trabalhista   |
| POST   | `/api/v1/plantoes/:id/reagendamentos`                        | Família propõe novo horário         |
| GET    | `/api/v1/plantoes/:id/reagendamentos`                        | Participantes consultam histórico   |
| POST   | `/api/v1/plantoes/:id/reagendamentos/:solicitacaoId/aceitar` | Profissional aceita o novo horário  |
| POST   | `/api/v1/plantoes/:id/reagendamentos/:solicitacaoId/recusar` | Profissional mantém o horário atual |
| POST   | `/api/v1/plantoes/:id/recorrencia`                           | Família propõe série finita         |
| GET    | `/api/v1/plantoes/:id/recorrencia`                           | Participantes consultam a série     |
| POST   | `/api/v1/plantoes/:id/recorrencia/:serieId/aceitar`          | Profissional ativa as ocorrências   |
| POST   | `/api/v1/plantoes/:id/recorrencia/:serieId/recusar`          | Profissional recusa a série         |

---

## 5. Telas e componentes

| Rota                         | Página                                                 |
| ---------------------------- | ------------------------------------------------------ |
| `/plantoes`                  | Lista de plantões da família/profissional              |
| `/plantoes/novo`             | Wizard de criação por modo de escala                   |
| `/plantoes/:id`              | Detalhe com timeline, interessados, negociação e ações |
| `/plantoes/:id/interessados` | Lista de interessados para escolha da família          |

Componentes:

- `SeletorModoEscala`.
- `ListaInteressadosPlantao`.
- `BotaoManifestarInteresse`.
- `BotaoSelecionarProfissional`.
- `TimelineNegociacao`.
- `AlertaTrabalhista`.
- `ProfessionalPicker`, para convite direto por nome, código público, categoria ou favoritos.
- `PlantaoRescheduling`, para proposta familiar, resposta profissional e histórico.
- `PlantaoRecurrence`, para configurar, responder e navegar pelas ocorrências da série.

---

## 6. Casos de uso

### Caso 1: Demanda aberta com múltiplos interessados

1. Família cria demanda aberta.
2. Sistema envia convites/notificações para profissionais elegíveis.
3. Dois ou mais profissionais clicam "Tenho interesse".
4. Família recebe notificação e abre lista de interessados.
5. Família escolhe um profissional.
6. Apenas o escolhido vira profissional do plantão.
7. Plantão muda para `agendado`.

### Caso 2: Convite direto

1. Família abre "Buscar profissional" e pesquisa como em uma lista de contatos.
2. Família pode usar nome, código público, categoria ou visualizar somente favoritos.
3. Ao selecionar o perfil, o sistema associa internamente o `usuarioId`, sem solicitar nem exibir UUID.
4. Sistema cria convite direto.
5. Profissional aceita ou recusa.
6. Se aceitar, plantão muda para `agendado`.

### Caso 3: Negociação sem acordo

1. Família propõe valor diferente do valor base.
2. Sistema abre `em_negociacao`.
3. Rodadas seguem até 3.
4. Sem aceite, status vira `sem_acordo` e plantão volta a ficar disponível conforme regra aprovada.

### Caso 4: Convite ou demanda expira sem confirmação

1. O plantão permanece em `vago`, `convite_enviado`, `interesse_manifestado` ou `em_negociacao`.
2. O horário de início chega sem profissional confirmado.
3. Worker muda o plantão para `expirado` e encerra convite, interesses e negociação pendentes.
4. Família e profissionais envolvidos recebem aviso genérico, sem dados do paciente.

### Caso 5: Reagendamento consentido

1. Em um plantão futuro já `agendado`, a família propõe um novo início.
2. A duração e o valor originais são preservados; o horário vigente ainda não muda.
3. O profissional pode aceitar ou recusar a proposta.
4. No aceite, o banco bloqueia a agenda e repete a verificação de conflito na mesma transação.
5. Se houver conflito, a proposta continua pendente e o período original permanece intacto.
6. No aceite válido, o novo período é consolidado; na recusa, o período original é mantido.

### Caso 6: Série recorrente finita

1. A família parte de um plantão futuro já `agendado` e propõe de 2 a 12 ocorrências.
2. O intervalo pode ser 7, 14 ou 28 dias e a notificação não expõe dados do paciente.
3. Enquanto a proposta está pendente, nenhuma ocorrência adicional existe.
4. O profissional pode recusar sem alterar o plantão base.
5. No aceite, o banco bloqueia a agenda e verifica todos os períodos antes da primeira inserção.
6. Um conflito em qualquer data aborta toda a série; sem conflitos, as ocorrências preservam
   paciente, profissional, duração, valores e alerta trabalhista.
7. Cancelamentos e pagamentos continuam individuais por ocorrência no MVP.

---

## 7. Testes

- Unit: cálculo de taxa, duração, status, manifestação de interesse.
- Integração: vários profissionais manifestam interesse, mas só um é selecionado.
- Integração: família visualiza interessados após notificação.
- Integração: cancelar profissional não cancela demanda inteira.
- E2E Playwright local: família cria demanda aberta → cuidador visualiza somente dados não sensíveis
  → manifesta interesse com mensagem → família escolhe o profissional → plantão fica `agendado`.
- E2E Playwright local de negociação: aceite exige a confirmação final da contraparte e trava o
  valor negociado; a recusa na terceira rodada registra `sem_acordo` e reabre a demanda como
  `vago`/`demanda_aberta`, sem profissional vinculado.
- E2E Playwright local de compromissos futuros: reagendamento recusado mantém o período original e o
  aceite posterior altera somente o horário; recorrência aceita cria três ocorrências quinzenais e
  recorrência recusada não cria nenhuma ocorrência.
- O cenário usa duas contas completas, roda em viewport de 412 px, passa na auditoria Axe e remove
  usuários, registros e mídias privadas automaticamente ao final.
- Smoke local reproduzível: convite direto e aceite, demanda aberta com interesse e seleção,
  negociação aceita com recálculo do valor, conflito de agenda e expiração automática idempotente,
  além de reagendamento e recorrência com autorização, recusa, conflito e aceite, todos com JWT/RLS
  reais.
- Suíte automatizada: 263 testes (54 shared, 137 backend e 72 frontend).

---

## 8. Decisões técnicas

| Decisão                                       | Por quê                                                                                      |
| --------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `convites_plantao` separado de `notificacoes` | Convite controla estado; notificação só avisa                                                |
| `interesses_plantao` separado                 | Evita tratar interesse como aceite                                                           |
| Status em `snake_case`                        | Consistência entre banco, backend e frontend                                                 |
| `profissional_id` nullable                    | Demanda aberta nasce sem profissional confirmado                                             |
| RPCs autenticadas para transições compostas   | Mantêm plantão, convite, interesse e notificação atômicos                                    |
| Advisory lock por agenda profissional         | Evita dupla confirmação concorrente no mesmo horário                                         |
| Início do plantão como prazo final            | Regra objetiva; depois desse instante o atendimento não pode mais ser preenchido normalmente |
| Expiração em RPC interna com lock             | Plantão e estados dependentes encerram juntos, sem corrida com o worker                      |
| Aviso genérico aos envolvidos                 | Comunica o encerramento sem expor o cliente assistido fora da plataforma                     |
| Reagendamento por proposta e aceite           | Evita alteração unilateral de um compromisso confirmado                                      |
| Duração e valor preservados                   | Reagenda o compromisso sem renegociar seu escopo econômico                                   |
| Uma proposta pendente por plantão             | Evita respostas ambíguas e concorrência entre horários alternativos                          |
| Verificação atômica no aceite                 | Impede consolidar o novo período se a agenda mudou desde a proposta                          |
| Série finita de 2 a 12 ocorrências            | Limita exposição operacional e evita geração indefinida                                      |
| Intervalos fixos de 7, 14 ou 28 dias          | Evita ambiguidade de mês civil no MVP                                                        |
| Consentimento antes de gerar                  | Não cria compromissos confirmados unilateralmente                                            |
| Validação integral antes das inserções        | Um conflito aborta toda a série, sem ocorrência parcial                                      |
| Pagamento e cancelamento por ocorrência       | Preserva conciliação e políticas já existentes                                               |

## 8.1 Implementado em 2026-07-16

- Migration `20260716160000_criar_plantoes.sql` com `plantoes`, `convites_plantao`, `interesses_plantao`, `negociacoes_plantao` e `aceites_risco_trabalhista`, todas com RLS.
- Migration `20260717165000_grant_service_role_usuarios.sql` corrigindo permissões administrativas de `usuarios` para sincronização Auth.
- Migration `20260717173000_notificacoes_basicas_plantoes.sql` com notificações internas de plataforma para eventos básicos de plantão.
- Migration `20260721105500_fila_emails_notificacoes.sql` com outbox transacional, RLS, idempotência, limite por destinatário e retentativas para e-mails.
- Migration `20260721111500_registrar_negociacao_sem_acordo.sql` para auditar o encerramento sem acordo da terceira rodada.
- Schemas compartilhados de plantão, interesse e negociação em `packages/shared`.
- Backend com criação, listagem, detalhe, cancelamento, convite, aceite/recusa de convite, manifestação de interesse, listagem de interessados, seleção pela família, negociação completa e aceite de risco.
- Negociação alternada em até 3 rodadas, piso de 70%, histórico consultável, aceite somente pela contraparte e recálculo/trava de `valor_bruto`, taxa e valor líquido.
- Na recusa da terceira rodada, a negociação registra `sem_acordo` e o plantão volta a `vago`/`demanda_aberta`, sem profissional vinculado.
- Frontend com timeline de negociação, proposta/contraproposta e confirmação final obrigatória antes de aceitar e travar o valor.
- Criação de convite direto com seletor de profissionais por nome, código público curto, categoria e favoritos; o UUID fica oculto e é enviado somente após a seleção.
- Confirmação, seleção e aceite de negociação verificam conflito com plantões `agendado` ou `em_andamento` no mesmo intervalo.
- E-mails básicos processados fora da requisição por worker Resend, com timeout de 10 segundos, idempotência por notificação, máximo de 3 envios/minuto por destinatário e até 3 tentativas.
- `EMAIL_ENABLED=false` mantém a fila persistida sem envio externo; ao ativar, `RESEND_API_KEY` torna-se obrigatória.
- Testes cobrem schemas, regras de piso/rodadas, rotas de negociação, dupla confirmação no frontend, template seguro e provedor de e-mail.

## 8.2 Endurecimento e validação em 2026-07-27

- Migration `20260728000000_endurecer_plantoes.sql` com RPCs autenticadas para criação, transições
  do ciclo e negociação. Todas derivam o ator de `auth.uid()` e bloqueiam a linha do plantão.
- Seleção, aceite de convite e aceite de negociação bloqueiam a agenda do profissional na transação
  e repetem a verificação de sobreposição antes de confirmar.
- Leituras comuns usam o JWT e as políticas RLS; o serviço de rotas não importa mais
  `supabaseAdmin`.
- O smoke cria três fluxos sintéticos completos e remove plantões, notificações, mídias e contas ao
  final.
- O contrato de `Plantao` passou a aceitar o timestamp com offset devolvido pelo PostgreSQL, com
  teste de regressão.
- Migrations `20260728120000_expirar_plantoes_abertos.sql` e
  `20260728120100_escopo_expiracao_plantoes.sql` com transição interna, locks, encerramento dos
  estados vinculados e filtro opcional usado em validações direcionadas.
- Worker dedicado controlado por `PLANTOES_WORKER_ENABLED`, com execução a cada cinco minutos.
- Smoke `plantao_expiracao_idempotente`, cobrindo acesso interno, notificação dos envolvidos,
  cancelamento do interesse e bloqueio de manifestação tardia.

## 8.3 Reagendamento implementado em 2026-07-27

- Migrations `20260728130000_reagendamento_plantoes.sql` e
  `20260728130100_corrigir_trigger_reagendamento.sql` com histórico protegido por RLS, uma proposta
  pendente por plantão, RPCs autenticadas e encerramento automático ao sair de `agendado`.
- Somente a família titular propõe e somente o profissional confirmado responde; escritas diretas na
  tabela são negadas.
- O aceite usa advisory lock por profissional e `plantao_tem_conflito_agenda`, excluindo apenas o
  próprio plantão. Erros preservam a proposta e o horário originais por atomicidade.
- Notificações `reagendamento_solicitado`, `reagendamento_aceito` e `reagendamento_recusado` usam
  conteúdo genérico e chave idempotente.
- O detalhe do plantão calcula o fim pela duração atual, mostra ao profissional os dois horários e
  mantém um histórico legível para ambos os participantes.
- Smoke `plantao_reagendamento_consentido_rls_conflito` cobre bloqueio de escrita direta, ator
  incorreto, conflito, recusa, aceite válido, repetição inválida e preservação de valor/duração.

## 8.4 Plantões recorrentes implementados em 2026-07-27

- Migrations `20260728140000_plantoes_recorrentes.sql` e
  `20260728140100_cascata_series_plantoes.sql` com série protegida por RLS, vínculo numerado das
  ocorrências e limpeza administrativa consistente.
- A família propõe somente a partir de plantão futuro confirmado e o profissional alocado é a única
  conta capaz de aceitar ou recusar.
- O aceite usa advisory lock para a agenda e valida todas as datas antes de inserir; a transação
  reverte integralmente diante de qualquer conflito.
- Ocorrências acima de 12 horas recebem aceite de risco próprio, ligado à série e ao número da
  ocorrência.
- A interface oferece intervalos claros, limite de quantidade e links para cada plantão ativo;
  pagamentos e cancelamentos permanecem individuais.
- Smoke `plantao_recorrente_atomico_rls_conflito` cobre escrita direta negada, ator incorreto,
  conflito sem criação parcial, recusa, nova proposta, aceite, repetição inválida, intervalo, valores
  e duração.

---

## Correções de desistência — 29/09/2026

- A migration `20260922190000_desistencia_profissional.sql` foi aplicada ao Supabase local.
- `POST /api/v1/plantoes/:id/desistir` exige o profissional vinculado, plantão futuro agendado e motivo de 10 a 1000 caracteres. Registra motivo/antecedência, cancela o compromisso e notifica a família. O espaço de escala é reaberto quando não há outro contrato ou cobertura familiar.
- O gatilho financeiro existente solicita estorno acima de 24 horas e marca análise manual nos demais casos. Isso registra o encaminhamento; não comprova uma devolução externa no Asaas.
- A interface exige confirmação, mostra erros da API e permite tentar novamente. O campo de motivo tem rótulo e ajuda separados para leitores de tela.
- O E2E cobre titularidade, motivo inválido, confirmação, erro/retry, cancelamento, uma única notificação, bloqueio de repetição, filtros de agenda/histórico, estorno solicitado, análise manual e bloqueio após o início. Axe verifica o formulário em temas claro e escuro.
- Os componentes de interessados e os filtros foram separados para respeitar as regras de tamanho/complexidade sem remover verificações.
- A limpeza local remove os registros sintéticos de desistência antes dos plantões e os registros de auditoria antes das contas.

## 9. Pendências

- [x] Reagendamento de plantão.
- [x] Plantão recorrente.
- [x] Critério final de expiração: horário de início sem confirmação.

---

## 10. Como validar manualmente

1. Como família, crie uma demanda aberta.
2. Como dois profissionais diferentes, clique "Tenho interesse".
3. Volte como família e veja a lista de interessados.
4. Escolha um profissional.
5. Confirme que apenas o escolhido aparece no plantão e o status fica `agendado`.
6. Teste uma negociação e confirme limite de 3 rodadas.
7. Como família, envie uma proposta abaixo do valor base, mas igual ou acima de 70%.
8. Como profissional, envie uma contraproposta ou clique em aceitar e confirme novamente no aviso final.
9. Confirme que o valor aceito aparece no plantão e não oferece nova negociação.
10. Em outro plantão, recuse a terceira rodada e confirme que o histórico mostra `Encerrada sem acordo` e a demanda volta a ficar vaga.
11. Com `EMAIL_ENABLED=false`, confirme no banco que a notificação criou um item pendente em `notificacoes_email`; ative a flag somente com uma chave Resend válida.
12. Em outro plantão, selecione convite direto e confirme que o campo é "Buscar profissional", sem entrada de ID.
13. Localize um perfil pelo nome, pelo código `QC-XXXXXXXX`, pela categoria e pela opção "Favoritos".
14. Selecione o profissional e confirme que o resumo mostra nome, categoria e código antes da criação.
15. Deixe uma demanda sem confirmação até o horário de início e execute o worker.
16. Confirme `expirado`, interesse `cancelado`, um aviso por envolvido e ausência de novas ações.
17. Execute novamente e confirme que nenhuma transição ou notificação é duplicada.
18. Em um plantão futuro agendado, proponha outro início como família e confirme que o período atual
    ainda não mudou.
19. Como profissional confirmado, recuse a primeira proposta e confira a manutenção do horário.
20. Proponha novamente, aceite como profissional e confira o novo período, o mesmo valor e o
    histórico das duas respostas.
21. Tente aceitar um horário que conflita com outro plantão confirmado e confirme erro sem mudança
    do período original.
22. Em outro plantão futuro agendado, proponha uma série semanal de quatro ocorrências.
23. Como profissional, recuse e confirme que nenhum novo plantão foi criado.
24. Faça nova proposta quinzenal, aceite e confirme quatro plantões numerados, com os mesmos valores
    e duração.
25. Crie previamente um conflito em uma das datas e confirme que o aceite falha sem gerar qualquer
    ocorrência parcial.

---

## 11. Links úteis

- [Regras §5 e §7](../02-regras-de-negocio.md#5-plantão-objeto-central)
- [Banco §4.5](../08-banco-de-dados.md#45-plantoes)
- [Máquinas de estado](../14-maquinas-de-estado.md)

---

Versão: 1.8 | Última atualização: 2026-07-29
