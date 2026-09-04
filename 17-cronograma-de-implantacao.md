# 17 — Cronograma de implantação do sistema

> Cronograma sugerido para construir, validar e implantar o sistema Quero Cuidar do zero, seguindo o roadmap modular aprovado.

---

## 1. Premissas

- Desenvolvimento incremental por módulo.
- Cada módulo entrega backend, frontend, testes e documentação.
- A pessoa dona do produto valida cada etapa no navegador antes do próximo módulo.
- Ambiente de staging deve existir antes dos fluxos de negócio principais.
- Produção só recebe módulos validados em staging.
- O cronograma considera uma LLM ou pessoa desenvolvedora trabalhando com supervisão contínua da dona do produto.

---

## 2. Visão geral

| Fase | Semanas | Objetivo                            | Resultado esperado                                    |
| ---- | ------: | ----------------------------------- | ----------------------------------------------------- |
| 0    |       1 | Fundação técnica                    | Projeto roda localmente com base segura               |
| 1    |   2 a 3 | Identidade e onboarding             | Usuários conseguem se cadastrar e completar perfil    |
| 2    |   4 a 5 | Base operacional                    | Pacientes, busca e disponibilidade funcionando        |
| 3    |   6 a 8 | Marketplace de plantões             | Plantões, convites, interesses e escolha da família   |
| 4    |  9 a 10 | Execução do cuidado                 | Check-in, check-out e prontuário mínimo/completo      |
| 5    | 11 a 12 | Pagamentos e financeiro             | Cobrança, split e painéis financeiros                 |
| 6    | 13 a 14 | Reputação, materiais e notificações | Avaliações, score, materiais e notificações avançadas |
| 7    |      15 | Homologação final                   | Testes integrados, correções e aceite                 |
| 8    |      16 | Implantação em produção             | Go-live controlado                                    |

Tempo total estimado: **16 semanas**.

### Andamento atual — 2026-07-21

| Módulo | Situação     | Entrega validada                                                                  |
| ------ | ------------ | --------------------------------------------------------------------------------- |
| 0      | Concluído    | Fundação, monorepo, backend, frontend, qualidade e execução local                 |
| 1 a 4  | Em validação | Autenticação, perfis, clientes assistidos e busca de profissionais                |
| 5 e 6  | Em validação | Plantões, convites, presença, exceções e prontuário mínimo                        |
| 7      | Em validação | Três tipos de prontuário, pediatria, assinatura no check-out e histórico familiar |
| 8+     | Não iniciado | Aguardam o aceite do módulo 7                                                     |

Próximo marco do cronograma: validação manual do prontuário completo pela pessoa dona do produto.
Após o aceite, iniciaremos o Módulo 8, com pagamentos no sandbox Asaas.

---

## 3. Cronograma detalhado

### Semana 1 — Fundação

Módulo: **0 — Fundação**

Entregas:

- Monorepo criado.
- Backend e frontend rodando localmente.
- TypeScript strict, ESLint, Prettier e CI inicial.
- Tailwind, shadcn/ui e design tokens configurados.
- Supabase, Redis opcional, logger e env validation configurados.
- `.env.example` criado.

Validação:

- `pnpm dev` sobe backend e frontend.
- Health check responde.
- Tela inicial abre em tema claro e escuro.
- Dona do produto consegue rodar o projeto localmente ou visualizar em ambiente compartilhado.

---

### Semana 2 — Autenticação

Módulo: **1 — Autenticação**

Entregas:

- Registro, login, logout e refresh.
- Verificação de email.
- Recuperação e redefinição de senha.
- MFA opcional.
- Códigos de recuperação MFA de uso único.
- Access token em memória e refresh em cookie HttpOnly.

Validação:

- Usuário família consegue criar conta, verificar email e entrar.
- Usuário profissional consegue criar conta e entrar.
- Senha esquecida funciona.
- Login sem email verificado é bloqueado.
- Usuário recupera o acesso com um código salvo quando perde o autenticador.

---

### Semana 3 — Cadastros e perfis

Módulo: **2 — Cadastros / Perfis**

Entregas:

- Perfil família.
- Perfil profissional.
- Foto ao vivo.
- Vídeo de apresentação.
- Documentos.
- Bloqueio de operação para perfil incompleto.

Validação:

- Família completa onboarding.
- Profissional completa onboarding.
- Profissional incompleto não aparece na busca.
- Campos obrigatórios são validados no backend.

---

### Semana 4 — Pacientes

Módulo: **3 — Pacientes**

Status em 2026-07-15: **implementação concluída; validação da pessoa dona em andamento**.

Entregas:

- CRUD de paciente.
- Soft delete.
- Endereço com latitude/longitude.
- Tipo de prontuário sugerido.
- IMC calculado.

Validação:

- Família cadastra, edita e exclui paciente.
- Paciente aparece nos fluxos que dependem dele.
- Paciente excluído não aparece em calendário/listagens.

---

### Semana 5 — Busca de profissionais

Módulo: **4 — Busca de profissionais**

Status em 2026-07-16: **implementação, migração e validação remota concluídas; liberado para validação manual da pessoa dona**.

Entregas:

- Busca com filtros.
- Ordenação por score/distância/valor.
- Favoritos.
- Disponibilidade real e conflito de agenda.
- Empty state com CTA para criar demanda aberta.

Validação:

- Família busca profissionais por paciente, distância, disponibilidade e tipo.
- Profissional indisponível não pode ser contratado diretamente.
- Sem disponibilidade, o sistema orienta criar demanda.

---

### Semanas 6 e 7 — Plantões, convites e interesses

Módulo: **5 — Plantões + notificações básicas**

Entregas:

- Criação de plantão.
- Convite direto.
- Demanda aberta.
- Manifestação de interesse.
- Lista de interessados.
- Seleção final pela família.
- Negociação com até 3 rodadas.
- Alertas trabalhistas.
- Notificações básicas de convite, interesse e seleção.

Validação:

- Mais de um profissional manifesta interesse.
- Interesse não confirma plantão.
- Família escolhe um profissional.
- Plantão muda para `agendado` somente após escolha/aceite correto.
- Negociação respeita 3 rodadas e piso de 70%.

---

### Semana 8 — Estabilização do marketplace

Objetivo:

- Corrigir bugs dos fluxos de plantão.
- Testar cenários de borda.
- Validar permissões entre família e profissional.
- Revisar UX mobile dos fluxos principais.

Validação:

- E2E completo: família cria demanda aberta → profissionais manifestam interesse → família escolhe → plantão agenda.
- Cancelamento de profissional não cancela a demanda inteira.
- Calendário e listas mostram o mesmo status oficial do backend.

---

### Semana 9 — Check-in, check-out e prontuário mínimo

Módulo: **6 — Check-in / Check-out + prontuário mínimo**

Entregas:

- Check-in com foto ao vivo e geolocalização.
- Janela de check-in.
- Check-in excepcional com aprovação da família.
- Check-out com bloqueio por prontuário pendente.
- Prontuário mínimo liberado após check-in.

Validação:

- Dentro da janela, check-in funciona.
- Fora da janela, sistema solicita aprovação excepcional.
- Família aprova ou recusa.
- Prontuário só abre após check-in.
- Check-out sem prontuário é bloqueado.

---

### Semana 10 — Prontuário completo

Módulo: **7 — Prontuário completo**

Entregas:

- Prontuário Tipo 1.
- Prontuário Tipo 2.
- Prontuário Tipo 3.
- Variação pediátrica.
- Assinatura/finalização.
- Histórico para família.

Validação:

- Tipo correto abre conforme paciente.
- Prontuário finalizado não é editável.
- Família visualiza histórico.
- Dados sensíveis respeitam permissões.

---

### Semana 11 — Pagamentos

Módulo: **8 — Pagamentos (Asaas)**

Entregas:

- Integração Asaas sandbox.
- Criação de cobrança.
- Webhook idempotente.
- Split via Wallet ID.
- Estorno conforme regra.
- Serviço de pagamento separado de plantões.

Validação:

- Família paga em sandbox.
- Pagamento é confirmado via webhook.
- Split ocorre após check-in, check-out, prontuário e contestação.
- Reenvio de webhook não duplica efeito.

---

### Semana 12 — Financeiro

Módulo: **9 — Financeiro**

Entregas:

- Painel financeiro da família.
- Painel financeiro do profissional.
- Extratos.
- Resumo mensal.
- Estrutura para taxa dinâmica futura.

Validação:

- Família vê gastos por mês.
- Profissional vê bruto, taxa e líquido.
- Valores batem com pagamentos e plantões.

---

### Semana 13 — Avaliações, score e selo

Módulo: **10 — Avaliações, Score e Selo**

Entregas:

- Avaliação família → profissional.
- Avaliação profissional → família.
- Cálculo de score.
- Selo bronze/prata/ouro.
- Recalculo periódico.

Validação:

- Avaliação só aparece após pagamento confirmado.
- Uma avaliação por par por plantão.
- Score e selo atualizam conforme critérios.

---

### Semana 14 — Materiais e notificações avançadas

Módulos:

- **11 — Materiais**
- **12 — Notificações avançadas**

Entregas:

- Inventário de materiais.
- Consumo vinculado ao prontuário.
- Alertas de estoque/validade.
- Preferências de notificação.
- Reenvio automático.
- Stub ou integração WhatsApp via feature flag.
- Acesso de equipe multidisciplinar, se liberado.

Validação:

- Família registra materiais.
- Consumo reduz estoque.
- Alertas aparecem.
- Notificações críticas têm reforço.
- WhatsApp não expõe dado sensível.

---

### Semana 15 — Homologação final

Objetivo:

- Testar o sistema ponta a ponta em staging.
- Corrigir bugs críticos.
- Validar mobile.
- Validar segurança e permissões.
- Revisar documentação final.

Checklist:

- [ ] Cadastro família completo.
- [ ] Cadastro profissional completo.
- [ ] Paciente cadastrado.
- [ ] Busca funcionando.
- [ ] Demanda aberta funcionando.
- [ ] Interesse não confirma plantão.
- [ ] Família escolhe profissional.
- [ ] Check-in funciona.
- [ ] Check-in excepcional funciona.
- [ ] Prontuário abre e fecha corretamente.
- [ ] Pagamento sandbox funciona.
- [ ] Financeiro bate com pagamento.
- [ ] Avaliação aparece no momento correto.
- [ ] Notificações críticas funcionam.
- [ ] Calendário por pessoa assistida oferece mês, semana, dia e agenda.
- [ ] Plano de cobertura evidencia horários vagos sem criar falsos alertas.
- [ ] Escalas flexíveis e ações em lote preservam consentimento profissional.
- [ ] Resumos de cobertura e financeiro do calendário estão conciliados.
- [x] Mobile sem scroll horizontal nas telas cobertas pela homologação automatizada.
- [x] Tema claro e escuro testados nas telas cobertas.
- [x] Sem dados sensíveis em logs na auditoria automatizada atual.
- [x] RLS e ownership validados pelo smoke local.

### Evidências locais de homologação — 2026-07-27

- Configurações de notificações validadas em 390 × 844 nos temas claro e escuro, sem elementos
  ultrapassando o viewport e com o resumo diário legível e operável.
- Lista e detalhe de plantões, financeiro profissional e central de notificações auditados em 390
  px sem rolagem horizontal; alvos interativos visíveis medem ao menos 40 px.
- Configurações validadas também em 1280 × 800, com conteúdo limitado e centralizado no container
  previsto.
- Console do navegador sem avisos ou erros durante os fluxos auditados.
- A checagem ampla permanece aberta até repetir o roteiro com sessão familiar, dados de materiais e
  dispositivo real para câmera/GPS.

### Evidências locais de homologação — 2026-07-28 e 2026-07-29

- Regressão aprovada com 263 testes Vitest (54 shared, 137 backend e 72 frontend), lint, tipagem e
  três builds.
- Smoke local aprovado em 48 etapas reais, incluindo RLS, ownership, Realtime, reputação,
  transferência de cuidado, prontuário, pagamentos, financeiro e soft delete.
- Redis 7 real aprovou tentativas de autenticação, rate limit e timeout compartilhado de sessão por
  inatividade; o container temporário foi removido ao final.
- Doze E2E Playwright aprovados no Chromium: rota protegida, erro de login, sessão familiar,
  onboarding, logout, temas, viewports de 375 px e 412 px e os dois primeiros caminhos golden:
  perfil familiar com pessoa assistida e perfil profissional publicado na busca da família; o
  terceiro caminho cobre demanda aberta, interesse, seleção, cobrança Pix pendente, check-in,
  prontuário Tipo 2 obrigatório, check-out com PIN, confirmação do pagamento e avaliação familiar.
- A negociação cobre aceite com dupla confirmação e valor travado, além da terceira rodada sem
  acordo seguida da reabertura correta da demanda, preservando o desfecho no histórico.
- O check-in excepcional fora da janela cobre aprovação e recusa pela família: somente a aprovação
  cria evento excepcional e move o plantão para `em_andamento`.
- Reagendamento e recorrência cobrem recusas sem efeitos parciais e aceites que preservam o
  compromisso original; a série quinzenal validada cria exatamente três ocorrências com o mesmo
  valor, duração e profissional.
- Materiais cobrem cadastro familiar com lembrete de recompra, consumo imutável pelo profissional
  durante plantão ativo, saldo atualizado, relatório mensal e alerta crítico de estoque.
- O limitador global passou a isolar credenciais autenticadas pseudonimizadas, mantendo a cota por
  IP para tráfego anônimo; isso evita que usuários legítimos na mesma rede consumam a cota uns dos
  outros sem enfraquecer a proteção das rotas públicas.
- Auditoria Axe aprovou as telas cobertas sem violações sérias ou críticas. Os tokens de verde e
  vermelho do tema claro foram escurecidos para atingir contraste WCAG AA.
- O token semântico de sucesso também foi escurecido no tema claro depois que o selo “Disponível”
  revelou contraste de 2,2:1; uma segunda correção para `#047451` elevou o selo “Pronto para
  finalizar” de 4,43:1 para acima do mínimo WCAG AA.
- O cabeçalho móvel foi corrigido para não gerar rolagem horizontal, e o backend passou a aceitar
  com segurança as duas origens locais oficiais (`localhost` e `127.0.0.1`) fora de produção.
- Os wizards agora impedem submissão prematura na troca do botão da penúltima etapa, mostram erros
  apenas na etapa tentada e retornam à primeira etapa inválida na submissão final.
- A homologação usa `localhost` de ponta a ponta para validar corretamente o cookie de renovação com
  `SameSite=Strict`; a opção automática de prontuário aceita o valor vazio produzido pelo formulário.
- A oportunidade aberta preserva o nome da pessoa assistida para o cuidador antes do vínculo; o E2E
  localiza a demanda apenas por status, período e valor e confirma o nome somente após a seleção.
- A limpeza das fixtures foi serializada com repetição curta para falhas transitórias do Auth; a
  fixture operacional também remove pagamentos, avaliações e o plantão antes das contas; a regressão
  final confirmou zero contas `e2e` residuais.
- Câmera e geolocalização foram simuladas pelo Chromium, mantendo reais as validações de janela, raio,
  Storage privado, prontuário, assinatura, estados financeiros e avaliação no backend/banco local.
- A interface Pix e o pós-pagamento estão cobertos com uma cobrança local determinística; criação da
  cobrança e webhook reais continuam dependentes das credenciais do sandbox Asaas.
- Permanecem externas à homologação local: câmera/GPS em dispositivo real, SMTP transacional,
  sandbox Asaas, WhatsApp oficial e Web Push com credenciais válidas.
- A Central de Gestão da Assistência foi especificada em 2026-07-30 e é bloqueadora da versão
  candidata. Lista de plantões e painel financeiro isolado não atendem ao calendário operacional
  aprovado pela pessoa dona do produto.
- Exceção conhecida da auditoria: `pnpm audit --prod` ainda reporta o advisory
  `GHSA-qwww-vcr4-c8h2` no modo RSC do React Router. Esta aplicação é SPA e não habilita RSC; o
  pacote `react-router-dom` está na linha 7 e ainda não oferece correção sem migração principal para
  React Router 8.3.0. A migração deve ser planejada e validada separadamente.

Resultado esperado:

- Versão candidata a produção aprovada.

---

### Semana 16 — Implantação em produção

Objetivo:

- Colocar o sistema no ar com controle e capacidade de rollback.

Atividades:

- Configurar ambiente de produção.
- Configurar Supabase produção.
- Configurar domínio.
- Configurar variáveis de ambiente.
- Configurar Resend/domínio de email.
- Configurar Asaas produção somente após validação financeira.
- Rodar migrations em produção.
- Criar usuário admin inicial.
- Rodar smoke tests.
- Ativar monitoramento e logs.
- Fazer go-live com grupo pequeno de usuários.

Critério de sucesso:

- Família consegue cadastrar paciente e criar demanda.
- Profissional consegue manifestar interesse.
- Família consegue selecionar profissional.
- Fluxo operacional principal funciona sem intervenção técnica.

---

## 4. Marcos de decisão

| Marco | Quando           | Decisão                                     |
| ----- | ---------------- | ------------------------------------------- |
| M1    | Fim da semana 1  | Fundação aprovada para iniciar autenticação |
| M2    | Fim da semana 3  | Onboarding aprovado                         |
| M3    | Fim da semana 5  | Base operacional aprovada                   |
| M4    | Fim da semana 8  | Marketplace de plantões aprovado            |
| M5    | Fim da semana 10 | Execução do cuidado aprovada                |
| M6    | Fim da semana 12 | Pagamento/financeiro aprovado               |
| M7    | Fim da semana 15 | Go-live autorizado                          |

---

## 5. Riscos e mitigação

| Risco                                    | Impacto                        | Mitigação                                                         |
| ---------------------------------------- | ------------------------------ | ----------------------------------------------------------------- |
| Integração Asaas atrasar                 | Pagamento real fica bloqueado  | Usar sandbox e feature flag `ASAAS_ENABLED`                       |
| WhatsApp atrasar                         | Notificações externas parciais | Manter stub e usar plataforma/email                               |
| Regras de plantão mudarem                | Afeta coração do sistema       | Travar decisões no glossário e máquinas de estado                 |
| Geolocalização falhar em celulares       | Check-in comprometido          | Testar cedo em mobile real                                        |
| Usuário leigo se confundir               | Adoção reduzida                | Empty states orientativos e validação semanal com dona do produto |
| Dados sensíveis vazarem em canal externo | Risco LGPD                     | Sanitização, WhatsApp mínimo e auditoria                          |

---

## 6. Ordem mínima para um MVP demonstrável

Se for necessário apresentar antes da semana 16, o menor MVP demonstrável é:

1. Fundação.
2. Autenticação.
3. Perfis.
4. Pacientes.
5. Busca.
6. Plantões com demanda aberta.
7. Manifestação de interesse.
8. Escolha da família.
9. Check-in.
10. Prontuário mínimo.

Esse recorte demonstra o diferencial central: **família cria demanda, profissionais manifestam interesse e a família escolhe**.

---

Versão: 1.5 | Criado em: 2026-07-09 | Atualizado em: 2026-07-30
