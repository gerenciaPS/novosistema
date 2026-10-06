# Reteste funcional do Quero Cuidar — 16/09/2026

## Atualização da rodada das 17h33 (America/Sao_Paulo)

### Veredito

**Não é correto declarar 100% das funcionalidades aprovadas.** O código e os fluxos locais cobertos estão estáveis, mas o acesso online autenticado da família, integrações reais e alguns caminhos de interface ainda não foram comprovados ponta a ponta. Nenhum paciente, plantão ou pagamento real foi criado/alterado nesta rodada.

### Execução e evidências novas

| Verificação | Resultado |
|---|---|
| `pnpm check` (fronteiras, lint, tipos, unitários e build) | Aprovado; 342 testes unitários/de componentes (63 compartilhado, 174 backend, 105 frontend). |
| Playwright em ambiente **isolado** (`3002`/`5175`, Supabase local) | 18/18 cenários aprovados em Chromium. Incluem autenticação, recuperação por Mailpit, MFA, família/assistido, busca profissional, calendário, gestor, negociação, plantão, materiais, presença, prontuário, pagamento simulado, avaliação e notificações. |
| Exportação PDF da gestão de escala | Download concluído em navegador; PDF A4 horizontal, 1 página, não criptografado, renderizado e conferido visualmente. Cabeçalho, sete dias e nomes das linhas legíveis. A amostra não tinha plantões preenchidos, portanto conteúdo de turnos e filtros não está aprovado. |
| `pnpm test:coverage` | Aprovado, mas a cobertura unitária segue limitada: aproximadamente 35% no backend e 44% no frontend (E2E não entra nesses números). |
| Backend operacional online | `/api/v1/health/ready` respondeu 200/`ready` com assinatura interna válida. O túnel Cloudflare e o serviço do backend estavam ativos; acesso direto à API pelo túnel respondeu 403, como esperado. |
| Site online independente | `querocuidar.com.br/login` e o subdomínio Netlify responderam 401 sem sessão de proteção da equipe. Uma nova aba do Chrome não conseguiu atravessar o Netlify Edge Access. Isso impede auditoria online autenticada independente. |
| Higiene dos testes | Zero contas `e2e.*` remanescentes no Supabase local. |

Na primeira execução isolada, 4/18 testes falharam porque o auxiliar E2E ainda usava a porta `5173` para abas adicionais e permissão de localização. A configuração da suíte foi ajustada para aceitar `E2E_FRONTEND_PORT` e para **não reutilizar servidores já ativos**; repetida a execução completa, **18/18 passaram**. Essa falha era da infraestrutura de teste, não evidência de falha do produto.

### Falhas confirmadas e pendências por prioridade

1. **P1 — Recuperação por e-mail entregue com destino local antigo.** O link recebido anteriormente abriu `localhost:5173` no Safari, onde o aplicativo não estava ativo. A configuração de URL do Supabase hospedado foi corrigida para o domínio online e o fluxo local novo abriu a tela “Nova senha”, mas ainda falta demonstrar que um **novo e-mail de produção**, aberto em outro dispositivo/navegador, atravessa a proteção do Netlify, redefine a senha e permite login. Não reutilizar o e-mail antigo.
2. **P1 — Login online da família continua sem confirmação de uso.** A aba online do Chrome exibia “Não foi possível entrar.”, mensagem genérica da interface. O log do backend registra pelo menos um `/auth/login` com HTTP 200 no mesmo dia; isso prova que uma tentativa alcançou o backend e foi aceita, mas não prova que a sessão atual da usuária ficou utilizável. Não foi possível reproduzir a falha exata sem a senha, e a nova aba foi barrada pelo Netlify. Capturar código HTTP/erro de rede da tentativa da usuária e validar o redirecionamento para `/painel` sem compartilhar a senha.
3. **P1 — E-mail de produção não tem SMTP próprio.** O projeto hospedado continua sem configuração SMTP personalizada e tem limite baixo de envio do provedor padrão. Um e-mail chegou, portanto a entrega não é impossível, mas não há confiabilidade comprovada. Em `apps/backend/src/modules/auth/auth.service.ts`, `requestPasswordReset` ignora erros do Supabase diferentes de 429 e pode informar sucesso mesmo quando a solicitação falhou. Tratar e registrar esses erros preservando a resposta genérica para não revelar contas existentes.
4. **P1 — Dependência operacional do Mac/Redis.** O backend e o túnel estão saudáveis agora, mas continuam locais. O log do serviço contém encerramentos anteriores por `ClientClosedError` e acesso a `sendCommand` em cliente Redis nulo quando a dependência cai. Falta recuperação resiliente e monitoramento; sem o Mac, sessão iniciada e Docker, o site remoto não funciona plenamente.
5. **P2 — Integrações reais desligadas.** Flags online verificadas nesta rodada: Asaas, e-mail transacional próprio, WhatsApp e mapas desativados; Web Push ativado, mas entrega real não retestada. Pagamento Pix, webhook, estorno, split/repasse, e-mail externo, WhatsApp, mapas e Push em dispositivo **não estão aprovados**. Testar Asaas somente em sandbox antes de liberar movimentação financeira.
6. **P2 — Cobertura funcional incompleta apesar da suíte verde.** Ainda faltam E2E de adicionar/remover favoritos, matriz visual de sobreposições/exclusividade de escalas, exportação PDF com turnos e filtros selecionados, cópia/download de texto, fluxos de erro e retry financeiro, múltiplos assistidos em todos os módulos, Safari/Firefox e dispositivo real. Um caso unitário ou um E2E feliz não certifica todas as variantes.

### Próximo bloqueio para a auditoria online completa

É necessário que a usuária conclua o login na versão online e informe **apenas a mensagem ou o código de erro**, nunca a senha. Também será preciso uma forma autorizada de abrir a instância privada do Netlify durante a sessão de teste. Até isso ocorrer, a matriz acima comprova o ambiente local sintético e a saúde básica da infraestrutura, **não 100% do sistema online**.

---

## Escopo e limites

Esta rodada reexecutou os testes do código atual (`main`, commit `cfbdc83`) e os fluxos E2E locais com dados sintéticos. Nenhuma conta, paciente ou pagamento real foi alterado. O frontend online foi verificado somente até a barreira privada do Netlify; **não houve login na conta real da família nem transação financeira real**. Assim, “aprovado localmente” não equivale a “aprovado online”.

## Resultado objetivo

- `pnpm check`: aprovado (fronteira de `service_role`, lint, tipos, testes e build).
- Testes unitários/de integração: 63 no pacote compartilhado, 174 no backend e 105 no frontend; **342 aprovados**.
- Playwright: **18 de 18 cenários aprovados** em Chromium, incluindo telas responsivas de login.
- `pnpm test:coverage`: aprovado. Cobertura de instruções: compartilhado 92,11%, backend 35,31%, frontend 44,09%. Essa cobertura não inclui a execução E2E.
- Limpeza dos dados de teste: **0 usuários `e2e.%` remanescentes** no Supabase local.
- Backend online: `/health/live` e `/health/ready` devolveram 200 com banco e Redis `ok`, usando assinatura interna válida. A chamada direta externa ao backend devolveu 403, como previsto pela proteção.
- Site `querocuidar.com.br/login`: HTTP 401 e tela “This site is private”; a proteção da equipe Netlify impediu o reteste autenticado online.

## Matriz por funcionalidade

| Área | Exercício desta rodada | Resultado e ressalva |
|---|---|---|
| Cadastro, confirmação de e-mail e recuperação de senha | E2E com mensagem real no Mailpit local, consumo do link e novo login | Aprovado localmente; entrega no e-mail real da usuária não foi verificada. |
| Login, logout, sessão, papéis e rotas | E2E desktop/mobile e autorização por perfil | Aprovado localmente. |
| MFA | E2E TOTP, login e código de recuperação | Aprovado localmente. |
| Perfil da família e assistidos | E2E de conclusão de perfil e cadastro de assistido; testes de componentes/rotas | Aprovado localmente. |
| Perfil profissional e busca | E2E de cadastro profissional, mídias e busca familiar | Aprovado localmente. |
| Favoritos | Rotas/componentes e regressão de busca | Sem falha automatizada; fluxo completo de adicionar/remover favorito não foi refeito em navegador. |
| Calendário e escalas | Testes de geração 12x36, folga, 24h, customizada, resumo, acessibilidade; E2E de calendário | Aprovado nos casos cobertos. Coexistência/exclusividade de escalas complexas não recebeu uma nova matriz visual completa nesta rodada. |
| Plantões, recorrência, interesse e negociação | Testes de API e E2E de criação, interesse, seleção, negociação, remarcação e recorrência | Aprovado localmente. |
| Gestão de escala, gestor e compartilhamento | E2E de convite, vínculo, permissões e revogação; testes de filtros e mensagens exportadas | Aprovado nos casos cobertos. Na atualização das 17h33, PDF vazio foi baixado e renderizado; exportação com turnos e cópia para WhatsApp ainda não foram retestadas no navegador. |
| Presença e exceções | E2E de check-in/out, aprovação/recusa de exceção | Aprovado localmente. |
| Prontuário, materiais e avaliação | E2E ligado a plantão e testes de componentes | Aprovado localmente. |
| Pagamento e financeiro | E2E de pagamento simulado/Pix de teste, reflexo financeiro; testes de API | Aprovado somente no fluxo de teste. Cobrança, webhook, estorno, split e repasse reais não foram exercitados. |
| Notificações e acesso externo | E2E de preferências, contatos, convite, acesso temporário e revogação | Aprovado localmente; entrega externa de Push, e-mail e WhatsApp não foi comprovada. |
| Segurança/isolamento | Checagem de fronteiras e 18 E2E sem resíduo sintético | Aprovado no ambiente local. |

## Problemas e correções necessárias, por prioridade

### P0 — operação online e confiabilidade

1. **Hospedagem dependente do Mac e do Redis no Docker.** No início desta auditoria o Docker estava parado; o Redis não estava disponível, e o log do backend registrava falhas de conexão a cada poucos segundos. Após abrir o Docker, Supabase local e Redis ficaram saudáveis e `/health/ready` voltou a 200. O Supabase do backend online é hospedado (`ihnllhpajfgwhgocehpa.supabase.co`), mas backend, túnel Cloudflare e Redis continuam dependendo desta máquina. Corrigir com hospedagem/supervisão autônoma, monitoramento e plano de recuperação. Não abrir o serviço ao público enquanto isso não existir.
2. **Integrações reais desativadas.** No ambiente online, `ASAAS_ENABLED=false`, `EMAIL_ENABLED=false`, `WHATSAPP_ENABLED=false` e `MAPS_ENABLED=false`. Portanto pagamentos/repasses reais, e-mails transacionais próprios, WhatsApp e mapas não podem ser classificados como testados. Configurar credenciais e ambientes de homologação, depois executar E2E com webhooks/idempotência/estorno antes de qualquer uso financeiro real.
3. **Site ainda privado no Netlify.** O acesso ao domínio exige conta convidada no Netlify. É adequado para testes restritos, mas impediu este reteste online em navegador sem sessão autorizada. Definir quem precisa de acesso e validar pelo navegador autenticado antes de liberar pilotos.

### P1 — acesso, comunicação e cobertura de teste

4. **Recuperação de senha online sem entrega confiável — causa de configuração identificada em 16/09.** O E2E local com Mailpit passou, mas o projeto Supabase hospedado está sem SMTP próprio (`smtp_host`, `smtp_port` e remetente nulos), com limite padrão de 2 e-mails por hora. Um e-mail de recuperação chegou à usuária nesta data, porém continha um destino antigo `localhost:5173`; a entrega de uma nova mensagem com o destino corrigido ainda não foi validada. Configurar SMTP próprio com domínio/remetente verificados e retestar recebimento real. O método `AuthService.requestPasswordReset` também ignora todo erro do Supabase exceto HTTP 429, podendo mostrar sucesso indevido; instrumentar a falha sem revelar se a conta existe. A tentativa registrada pela tela em 15/09 foi abortada antes de resposta.

   Atualização da investigação: o projeto hospedado também tinha `site_url=http://localhost:5173` e permitia somente URLs locais de confirmação/recuperação. Em 16/09, `site_url` foi corrigido para `https://querocuidar.com.br` e as duas URLs de produção foram incluídas na lista permitida, sem remover as URLs locais de testes. **Essa correção não resolve a entrega de e-mail; ainda falta o SMTP próprio.**
5. **Web Push não foi comprovado em dispositivo.** A flag está ativa e o worker inicia, mas o banco online tem 0 assinaturas e 0 notificações Push; não houve entrega real. Há seis registros de “Falha ao processar fila Web Push — erro desconhecido” em 11/09, sem código de erro útil, embora a consulta atual à fila responda sem erro. Melhorar o log estruturado e executar inscrição/permissão/entrega em navegador real.
6. **Cobertura automatizada desigual.** Apesar dos 342 testes e 18 E2E verdes, a cobertura unitária do backend é 35,31% e a do frontend 44,09%. Priorizar testes de estados financeiros, falhas de integração, filtros/exportação PDF, alternância/exclusividade no navegador e combinações de perfil.

### P2 — experiência e manutenção

7. **Exportação PDF/texto:** lógica de formatação e filtro tem testes unitários. O PDF de uma semana sem plantões foi baixado e renderizado na atualização das 17h33; ainda falta validar plantões preenchidos/filtros, copiar o texto no navegador e casos de acentuação/turno noturno.
8. **Compatibilidade visual e acessibilidade:** o E2E atual cobre calendário e login responsivo, mas não há auditoria ampla atual de todas as telas em Safari/Firefox, telefone real, teclado/leitor de tela e tamanhos extremos. Reexecutar antes de piloto com famílias.
9. **Resiliência operacional:** simular desligamento/reinício do Redis, queda do túnel, indisponibilidade do Supabase hospedado e restauração de backup. O health check saudável após reabrir o Docker não substitui teste de recuperação com usuários conectados.

## Próxima sequência recomendada

1. Resolver o acesso online à conta de teste e capturar o erro exato da recuperação de senha, sem pedir nem manipular a senha da usuária.
2. Garantir backend/Redis/túnel autônomos e monitorados; repetir `health/ready` antes de cada sessão de teste.
3. Configurar e testar e-mail real e Push em dispositivo; depois Asaas **somente em sandbox**.
4. Acrescentar E2E para PDF/texto, favoritos, matriz completa de escalas, financeiro e falhas/retries de integração.
5. Executar nova auditoria online autenticada, incluindo Safari e celular, antes de considerar o sistema pronto para público ou valores reais.

## Integridade desta rodada

Na rodada original, o único arquivo criado foi este relatório. Na atualização das 17h33, foram alterados apenas três arquivos da **infraestrutura de testes** (`playwright.config.ts`, `e2e/test-user.ts` e `e2e/gestor-escala.e2e.spec.ts`) para isolamento de portas e teste de download PDF. Os E2E criaram e removeram contas sintéticas no Supabase local. Nenhum código funcional, migration, rota ou configuração de produção foi alterado nesta rodada.
