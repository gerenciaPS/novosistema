# 10 — Roadmap modular

> Ordem de implementação do projeto, módulo a módulo. Este é o **plano de voo** que a próxima LLM deve seguir.

---

## 1. Como ler este roadmap

- Cada módulo é uma **caixa fechada**: backend + frontend + testes + documentação atualizada **na mesma entrega**.
- **Não pular módulos**. A ordem foi pensada para que cada um destrave o próximo.
- **Não avançar** sem que a pessoa dona do produto tenha validado o módulo anterior no navegador.
- Cada módulo tem um **critério de pronto** claro. Só passa para o próximo quando todos os itens estão marcados.
- O fluxo de plantões aprovado é: demanda aberta → profissionais manifestam interesse → família escolhe → profissional confirmado → agendado.

---

## 2. Visão geral do roadmap

| #   | Módulo                                                              | Tempo estimado* | Pré-requisitos |
| --- | ------------------------------------------------------------------- | --------------- | -------------- |
| 0   | Fundação                                                            | 3 a 5 dias      | —              |
| 1   | Autenticação                                                        | 5 a 7 dias      | 0              |
| 2   | Cadastros / Perfis                                                  | 7 a 10 dias     | 1              |
| 3   | Pacientes                                                           | 3 a 5 dias      | 2              |
| 4   | Busca de profissionais                                              | 4 a 6 dias      | 2, 3           |
| 5   | Plantões + convites + interesse + negociação + notificações básicas | 10 a 14 dias    | 3, 4           |
| 6   | Check-in / Check-out + prontuário mínimo                            | 5 a 7 dias      | 5              |
| 7   | Prontuário completo                                                 | 6 a 10 dias     | 6              |
| 8   | Pagamentos (Asaas)                                                  | 7 a 10 dias     | 5, 6           |
| 9   | Financeiro                                                          | 4 a 6 dias      | 8              |
| 10  | Avaliações, Score e Selo Presença                                   | 5 a 7 dias      | 8              |
| 11  | Materiais                                                           | 4 a 6 dias      | 3, 7           |
| 12  | Notificações avançadas / WhatsApp / equipe multidisciplinar         | 5 a 7 dias      | 5, 7           |
| 13  | Central de Gestão da Assistência (calendário operacional)           | 12 a 18 dias    | 3, 5, 8, 9, 12 |

*Estimativa para LLM com supervisão da pessoa dona do produto. Pode variar conforme a complexidade real.

---

## 3. Ciclo padrão de cada módulo

```
1. Ler a doc do módulo em docs/novosistema/modulos/XX-nome.md
2. Confirmar requisitos com a pessoa dona do produto (quaisquer dúvidas)
3. Criar migration(s) — tabela + RLS + policies + índices
4. Rodar pnpm types:generate
5. Implementar backend (schema Zod → service → controller → rota)
6. Testes backend (unit + integração)
7. Implementar frontend (hook → tela)
8. Testes frontend (componentes + e2e do fluxo principal)
9. Validar manualmente no navegador (claro E escuro)
10. Atualizar a doc do módulo com o que foi implementado
11. Abrir PR com checklist completo
12. Após aprovação e merge: pessoa dona do produto valida em staging
13. Próximo módulo
```

---

## 4. Módulo 0 — Fundação

**Objetivo**: deixar o terreno arado para que todos os módulos seguintes nasçam consistentes.

### Entregas

- [x] Monorepo (pnpm workspaces): `apps/backend`, `apps/frontend`, `packages/shared`.
- [x] TypeScript strict configurado nos três projetos.
- [x] ESLint + Prettier + Husky + lint-staged configurados.
- [x] Tailwind v4 + design tokens em CSS variables (tema claro + escuro).
- [x] shadcn/ui instalado com componentes base.
- [x] Cliente Supabase configurado (user + admin).
- [x] Express base (helmet, cors, rate-limit, logger, error-handler).
- [x] Logger estruturado com `sanitizeForLog`.
- [x] Validação Zod de env vars no boot.
- [x] CI básico (lint, type-check, test, build) no GitHub Actions.
- [x] `.env.example` para backend e frontend.
- [x] `AGENT.md`, `README.md` e documentos de arquitetura lidos e referenciados.

### Critério de pronto

- `pnpm dev` sobe back e front sem erros.
- Health-check (`GET /health`) responde.
- Página inicial do frontend renderiza nos dois temas.
- Lint e testes passam.
- Pessoa dona do produto consegue subir o projeto na máquina dela.

---

## 5. Módulo 1 — Autenticação

**Objetivo**: cadastrar, fazer login, recuperar senha, verificar email e autenticar sessão com segurança desde o dia 1.

### Entregas

- [x] Migration `usuarios` vinculada a `auth.users`, com trigger e RLS.
- [x] Supabase Auth definido como autoridade única e validado pelo backend.
- [x] Endpoints de registro, login, logout, refresh, verificação e recuperação de senha.
- [x] Frontend: login, registro, verificar email, esqueci senha e redefinir senha.
- [x] Refresh em cookie HttpOnly + access em memória.
- [x] Rate limit por IP/email e bloqueio progressivo por conta.
- [x] Redis distribuído para bloqueios e rate limits em múltiplas instâncias, com chaves HMAC.
- [x] Timeout de 60 minutos por inatividade, compartilhado no Redis e renovado somente por atividade autenticada.
- [x] Verificação de email obrigatória.
- [x] MFA TOTP via Supabase Auth, com proteção `aal2` no backend.
- [x] Códigos de recuperação MFA de uso único, armazenados somente como hash.

### Critério de pronto

- Pessoa dona do produto consegue se cadastrar, receber email, verificar, fazer login, recuperar senha e ativar MFA.
- Testes de autenticação e IDOR cobertos.
- Sem warnings do Supabase.
- Doc do módulo atualizada com endpoints reais e como testar.

---

## 6. Módulo 2 — Cadastros / Perfis

**Objetivo**: onboarding completo de família e dos 4 tipos de profissional.

### Entregas

- [x] Migration: `perfis_familia`, `perfis_profissional`, CPF único global e RLS.
- [x] Backend e wizard em três etapas do perfil familiar.
- [x] Dados cadastrais e qualificações dos quatro tipos profissionais.
- [x] Upload privado de foto ao vivo, vídeo de apresentação e documentos.
- [x] Validação de CPF e unicidade.
- [x] Estado `perfil_completo` calculado a partir das pendências obrigatórias.
- [x] Foto ao vivo registrada como referência para validações futuras de identidade.

### Critério de pronto

- Família completa perfil até o ponto de cadastrar paciente/criar plantão.
- Profissional completa perfil até aparecer na busca.
- Profissional sem vídeo/foto fica invisível na busca por validação no backend.
- Doc do módulo atualizada com todos os campos por tipo.

---

## 7. Módulo 3 — Pacientes

**Objetivo**: família cadastra cliente assistido com todos os campos obrigatórios.

### Entregas

- [x] Migration: `pacientes`.
- [x] CRUD completo com soft delete.
- [x] Cálculo automático de IMC.
- [x] Sugestão de tipo de prontuário.
- [x] Latitude/longitude do endereço para busca e check-in.
- [x] Transferência consentida de cuidado entre famílias, com prazo, RLS e preservação histórica.

### Critério de pronto

- Família cadastra, edita e exclui paciente.
- Paciente aparece corretamente em busca, calendário e criação de plantão.
- Calendário não exibe nomes órfãos ou mockados.
- Doc do módulo atualizada.

---

## 8. Módulo 4 — Busca de profissionais

**Objetivo**: família encontra profissionais pelos filtros oficiais e recebe orientação quando não houver disponibilidade.

### Entregas

- [x] Endpoint `GET /profissionais/buscar` com filtros.
- [x] Disponibilidade real e conflito de agenda considerados na escalação direta.
- [x] Disponibilidade declarada sinalizada; conflito de agenda entra junto com plantões no Módulo 5.
- [x] Profissional indisponível aparece sinalizado e sem contratação direta.
- [x] Favoritos/listas de profissionais.
- [x] Empty state com CTA para criar demanda aberta.

### Critério de pronto

- Família busca e filtra profissionais.
- Profissionais sem perfil completo não aparecem.
- Ausência de disponibilidade orienta o próximo passo.
- Doc do módulo atualizada.

---

## 9. Módulo 5 — Plantões + notificações básicas

**Objetivo**: o coração do sistema. Criar plantões, convites, demandas abertas, manifestação de interesse, seleção pela família, negociação e notificações mínimas necessárias.

### Entregas

- [x] Migration: `plantoes`, `convites_plantao`, `interesses_plantao`, `negociacoes_plantao`, `aceites_risco_trabalhista`.
- [x] `tipo_solicitacao`: `convite_direto` ou `demanda_aberta`.
- [x] Status em `snake_case`.
- [x] Convite direto para profissional específico.
- [x] Demanda aberta para múltiplos profissionais.
- [x] Manifestação de interesse sem confirmação automática.
- [x] Lista de interessados para a família.
- [x] Seleção final pela família.
- [x] Negociação com até 3 rodadas, piso 70% e valor travado após aceite.
- [x] Notificações básicas internas: convite enviado, interesse manifestado, família escolheu, confirmação ao profissional.
- [x] Email das notificações básicas.
- [x] Expiração automática de convites e demandas não confirmados.
- [x] Reagendamento consentido, com histórico e nova verificação de conflito no aceite.
- [x] Séries recorrentes finitas, consentidas e criadas atomicamente.

### Critério de pronto

- Família cria plantão em convite direto e demanda aberta.
- Vários profissionais podem manifestar interesse na mesma demanda.
- Somente a família seleciona o profissional final.
- Interesse não transforma plantão em agendado.
- Negociação funciona ou encerra como `sem_acordo`.
- Alertas trabalhistas são exibidos e aceites registrados.
- Doc do módulo atualizada.

---

## 10. Módulo 6 — Check-in / Check-out + prontuário mínimo

**Objetivo**: validar presença física, abrir prontuário após check-in e bloquear finalização sem prontuário mínimo.

### Entregas

- [x] Migration: `eventos_presenca`, `solicitacoes_checkin_excepcional`, estrutura mínima de `prontuarios`.
- [x] Check-in com foto ao vivo, geolocalização e janela de 15 min antes até 30 min depois.
- [x] Solicitação de check-in excepcional com motivo.
- [x] Aprovação/recusa pela família.
- [x] Lembrete único aos 15 minutos e expiração exata aos 30 minutos para exceções pendentes.
- [x] Check-out com janela própria e bloqueio sem prontuário mínimo.
- [x] Auditoria de eventos presenciais e exceções.

### Critério de pronto

- Profissional faz check-in dentro da janela.
- Fora da janela, o sistema oferece solicitação excepcional.
- Família aprova/recusa e o sistema muda estado corretamente.
- Prontuário abre após check-in e deixa de ser editável após check-out.
- Doc do módulo atualizada.

---

## 11. Módulo 7 — Prontuário completo

**Objetivo**: prontuário em 3 tipos + variação pediátrica, com histórico, assinatura e permissões.

### Entregas

- [x] Migration da base evolutiva e tabelas `prontuarios_tipo1`, `prontuarios_tipo2`, `prontuarios_tipo3`, `prontuarios_pediatricos`.
- [x] Campos obrigatórios por tipo.
- [x] Status `rascunho` e `finalizado`.
- [x] Assinatura digital no check-out.
- [x] Histórico para família.
- [x] Templates familiares por paciente com snapshot, atividades e campos adicionais obrigatórios.

### Critério de pronto

- Profissional preenche prontuário do tipo correto durante plantão ativo.
- Família visualiza histórico.
- Prontuário finalizado não é editável sem fluxo auditado.
- Doc atualizada.

---

## 12. Módulo 8 — Pagamentos (Asaas)

**Objetivo**: cobrança via Asaas e repasse para profissional após entrega confirmada.

### Entregas

- [x] Migration: `pagamentos`, `webhooks_asaas`.
- [x] Serviço próprio de pagamento, separado de plantões.
- [x] Cobrança no agendamento.
- [x] Confirmação idempotente da cobrança hospedada após check-in (sem captura direta de cartão no MVP).
- [x] Repasse após check-out + prontuário + período de contestação.
- [x] Webhook idempotente.
- [x] Estorno para cancelamento conforme regra.

### Critério de pronto

- Família paga em sandbox.
- Profissional vê valor líquido após finalização e contestação.
- Webhook processa updates de status sem duplicar efeitos.
- Doc atualizada.

---

## 13. Módulo 9 — Financeiro

**Objetivo**: visão consolidada para família e profissional, mesmo antes de relatórios avançados.

### Entregas

- [x] Endpoints de resumo e extrato.
- [x] Família vê gastos mensais.
- [x] Profissional vê ganhos brutos, taxa e líquido.
- [x] Motor versionado por selo ativo, com snapshot histórico e política vigente neutra de 15%.

### Critério de pronto

- Família vê extrato mensal.
- Profissional vê ganhos detalhados.
- Dados batem com `pagamentos` e `plantoes`.
- Doc atualizada.

---

## 14. Módulo 10 — Avaliações, Score e Selo

**Objetivo**: avaliação bidirecional após pagamento e cálculo de reputação.

### Entregas

- [x] Migration: `avaliacoes` + colunas de score em `perfis_profissional`.
- [x] Avaliação uma vez por par por plantão.
- [x] Cron de recálculo de score e selo.
- [x] Recálculo imediato orientado a eventos, com o cron mantido como reconciliação.
- [x] Exibição de score/selo nos cards.
- [x] Resposta pública, única e imutável do profissional ao comentário recebido.

### Critério de pronto

- Família e profissional se avaliam após pagamento.
- Score atualiza automaticamente.
- Selo bronze/prata/ouro atribuído conforme critérios.
- Doc atualizada.

---

## 15. Módulo 11 — Materiais

**Objetivo**: inventário do paciente e alertas de reposição.

### Entregas

- [x] Migration: `materiais`, `consumos_material`, `alertas_materiais`.
- [x] CRUD de materiais.
- [x] Consumo a partir do prontuário.
- [x] Alertas de estoque e validade.

### Critério de pronto

- Família registra material, vê consumo e recebe alertas.
- Doc atualizada.

---

## 16. Módulo 12 — Notificações avançadas / WhatsApp / equipe multidisciplinar

**Objetivo**: completar notificações, canais externos e acesso controlado de equipe multidisciplinar.

### Entregas

- [x] Migration: `notificacoes`, `preferencias_notificacao`, `contatos_externos_familia`, `assinaturas_web_push`, `acessos_externos_prontuario`.
- [x] Preferências por canal e tipo.
- [x] Reenvio automático após 5 horas sem manifestação quando aplicável.
- [x] WhatsApp obrigatório para urgência < 12h, se feature flag ativa.
- [x] Stub/interface estável de WhatsApp enquanto integração real não estiver ativa.
- [x] Equipe externa acessa prontuário via link único + senha temporária.
- [x] Central e badge atualizados por Supabase Realtime autenticado, com fallback por polling.

### Critério de pronto

- Família e profissional recebem notificações previstas.
- Notificações críticas têm reforço.
- WhatsApp não expõe dados sensíveis.
- Equipe externa acessa apenas o permitido e tudo é auditado.
- Doc atualizada.

---

## 16.1 Módulo 13 — Central de Gestão da Assistência

**Objetivo**: transformar o calendário por pessoa assistida no centro operacional do produto,
reunindo planejamento de cobertura, escalas, plantões, pendências, ações rápidas e projeções
financeiras conciliáveis.

Especificação integral: [`modulos/13-central-gestao-assistencia.md`](./modulos/13-central-gestao-assistencia.md).

### Entregas

- [ ] Calendário por pessoa assistida com visões mensal, semanal, diária e agenda.
- [ ] Plano de cobertura separado dos plantões contratados.
- [ ] Lacunas calculadas somente nos horários em que existe necessidade planejada.
- [ ] Escalas flexíveis, inclusive noturnas e de 24 horas.
- [ ] Recorrências para todos os dias, dias úteis, finais de semana, dias selecionados e datas
      personalizadas.
- [ ] Prévia de ações em lote com datas, conflitos, horas, alertas e custo previsto.
- [ ] Identificação de favorito, profissional que já atendeu, rede própria e plataforma.
- [ ] Resumos diário, semanal e mensal de cobertura e financeiro.
- [ ] Ações rápidas para criar, editar, cancelar, duplicar, copiar e repetir programações.
- [ ] Integração contextual com plantão, presença, prontuário, pagamento, notificação e profissional.
- [ ] Agenda profissional limitada aos próprios compromissos.
- [ ] RLS, auditoria, concorrência, idempotência, acessibilidade e responsividade.

### Critério de pronto

- A família administra a assistência de uma pessoa olhando prioritariamente para a central.
- Um período planejado sem plantão aparece imediatamente como falta de cobertura.
- Copiar uma escala não confirma profissional sem novo consentimento.
- Totais do calendário batem com plantões e pagamentos do mesmo período.
- Família e profissional enxergam apenas o escopo autorizado.
- Fluxos críticos passam em integração real, smoke, Playwright, mobile, tema claro/escuro e Axe.
- Pessoa dona do produto valida o módulo completo no navegador.

Este módulo é bloqueador da homologação final. As referências genéricas ao calendário nos módulos
anteriores não representam esta entrega e não podem ser usadas como evidência de conclusão.

---

## 16.2 Endurecimento transversal pós-implementação

Auditoria local de 2026-07-27 identificou serviços legados acionados por rotas que ainda usam o
cliente `service_role`. A migração será incremental, preservando as regras atuais e adicionando
smoke tests reais antes de remover cada acesso administrativo.

- [x] Pacientes: JWT + RLS nas operações comuns e RPC mínima para soft delete com ownership.
- [x] Perfis: onboarding e confirmação de mídia com JWT/RLS, RPCs derivadas de `auth.uid()` e
      Storage restrito à pasta do próprio usuário.
- [x] Busca de profissionais: separar dados públicos/privados, agenda e assinaturas de mídia.
- [x] Plantões e conflito de agenda: transições compostas em RPCs autenticadas e atômicas, com
      bloqueio concorrente da agenda profissional.
- [x] Check-in/check-out e prontuários: JWT/RLS, Storage privado e RPCs mínimas para transições,
      exceções e finalizações auditáveis.
- [x] Pagamentos: leituras autenticadas com JWT/RLS, comandos financeiros em RPCs internas de
      escopo mínimo e `service_role` isolado no webhook/worker.
- [x] MFA e códigos de recuperação: JWT/RPC para estado e códigos, pepper dedicado e remoção de
      fatores isolada numa fronteira administrativa mínima.
- [x] Adicionar verificação de CI que impeça novos imports de `supabaseAdmin` em serviços de rota,
      com allowlist explícita e decrescente para os pontos legados.

---

## 17. Princípios de execução

1. **Não otimize prematuramente** — escreva código claro primeiro, otimize depois com profiler.
2. **Não generalize sem 3 casos** — esperar 3 ocorrências antes de criar abstração.
3. **Não invente requisito** — se está na dúvida, pergunte à pessoa dona do produto.
4. **Não esconda erros** — toda falha vai para o log estruturado e o usuário recebe mensagem clara.
5. **Não pule documentação** — módulo sem doc atualizada não é módulo pronto.
6. **Não trate interesse como aceite** — interesse é apenas uma etapa anterior à escolha da família.

---

## 18. Quando parar e validar

A pessoa dona do produto valida cada módulo no navegador. Antes de avançar para o próximo, a LLM deve confirmar:

- [ ] "Você conseguiu testar o fluxo X de ponta a ponta?"
- [ ] "Apareceu algum erro no console do navegador?"
- [ ] "Você gostou de como ficou visualmente (claro **e** escuro)?"
- [ ] "Há algo neste módulo que você acha que precisa ajustar antes de avançarmos?"

Se sim → ajustar → revalidar. Se não → próximo módulo.

---

Versão: 2.0 | Última atualização: 2026-07-30
