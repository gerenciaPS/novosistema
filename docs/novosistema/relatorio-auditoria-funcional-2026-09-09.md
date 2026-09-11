# Relatório de auditoria funcional — Quero Cuidar

Data da execução: 09/09/2026

Ambientes avaliados: aplicação local, Supabase local, backend publicado por túnel Cloudflare e frontend Netlify protegido

Escopo: testes funcionais, integração, responsividade, acessibilidade, segurança de acesso por perfil e estado operacional do deploy
Política desta rodada: diagnóstico apenas; nenhum código funcional foi alterado

## 1. Parecer executivo

O sistema possui uma base funcional ampla e consistente. Cadastro por perfil, autenticação, painel da família, pessoas assistidas, busca de profissionais, calendário, escalas, plantões, negociação, presença, prontuário, materiais, financeiro, gestor de escala, MFA e acesso externo foram exercitados com sucesso em cenários reais locais.

Apesar disso, o sistema **ainda não deve ser considerado pronto para abertura pública ou operação assistencial/financeira real**. Ele está adequado para testes internos controlados, desde que o computador que hospeda o backend, o Supabase local, o Redis e o túnel permaneça ligado e conectado.

Os principais bloqueadores são:

1. confirmação de e-mail e redefinição de senha incompatíveis com o formato de callback atualmente retornado pelo Supabase;
2. integrações reais de e-mail transacional e Asaas desativadas no backend online;
3. risco de queda do backend durante falha/reconexão do Redis;
4. exportação PDF/texto da tela Escala Home Care ainda não implementada;
5. calendário não atualiza imediatamente após algumas mutações sem recarregar a página;
6. problemas críticos de semântica ARIA e contraste, especialmente no calendário;
7. o frontend online está protegido pelo Netlify e exige uma conta autorizada no Netlify antes de abrir o aplicativo.

## 2. Cobertura e método

Foram realizados:

- lint, verificação de tipos, build e testes automatizados do monorepo;
- suíte E2E Playwright em navegador real;
- navegação manual por rotas de família, profissional, gestor e administrador;
- criação de contas públicas nos cinco perfis disponíveis;
- criação de gestor somente por convite administrativo;
- criação, substituição e bloqueio de escalas concorrentes;
- preenchimento de plantões com profissional e familiar;
- publicação de oportunidade, manifestação de interesse e seleção;
- testes de presença, pagamento local, prontuário, materiais e financeiro;
- autenticação multifator completa com TOTP e códigos de recuperação;
- contato e acesso externo temporário;
- auditoria Axe em desktop e inspeção de responsividade desktop/celular;
- validação do frontend Netlify, túnel Cloudflare, backend, Redis e Supabase.

Foram usados dados sintéticos com endereços `e2e.*@example.test` e `audit.*@example.test`. Ao final, 19 usuários sintéticos e seus dados dependentes foram removidos. A limpeza foi conferida: usuários, pacientes e pagamentos sintéticos ficaram zerados.

## 3. Resultado automatizado

### 3.1 Qualidade e testes unitários/integrados

Comando geral `pnpm check`:

- lint: aprovado;
- TypeScript: aprovado;
- build: aprovado;
- testes do pacote compartilhado: 60 aprovados;
- testes do backend: 165 aprovados;
- testes do frontend: 92 aprovados;
- total: **317 testes aprovados**.

### 3.2 E2E Playwright

Total: 12 cenários.

- 3 aprovados integralmente;
- 6 concluíram todas as asserções funcionais, mas foram marcados como falha somente durante a limpeza, porque a API administrativa do Supabase devolveu `AuthRetryableFetchError` ao excluir usuários;
- 3 detectaram falhas reais de contraste/acessibilidade.

Os seis fluxos funcionalmente aprovados, apesar da falha de limpeza, foram:

- agendamento futuro;
- materiais;
- negociação;
- interesse em oportunidade;
- presença excepcional;
- pagamento, presença e prontuário.

A falha de limpeza também revelou um problema de ciclo de vida de dados: chaves estrangeiras de tabelas de auditoria impedem a exclusão direta de usuários. Isso merece uma política explícita para exclusão de conta/LGPD e para manutenção dos testes.

## 4. Matriz funcional

| Módulo | Resultado | Observações |
|---|---|---|
| Login, logout e sessão | Aprovado | Redirecionamento e proteção de rotas funcionam. |
| Cadastro público | Aprovado com ressalva | Família, cuidador, técnico, enfermeiro e outro profissional foram cadastrados. Gestor não aparece no cadastro público, como definido. |
| Confirmação de e-mail | Falhou na experiência | A conta é confirmada no Supabase, mas a página continua dizendo para verificar o e-mail. Tokens ficam no fragmento da URL. |
| Recuperação de senha | Parcial/alto risco | Solicitação e envio do e-mail funcionam localmente. A tela de nova senha aceita somente `token_hash`, mas o callback atual usa fragmento de sessão, repetindo a incompatibilidade da confirmação. |
| MFA | Aprovado | QR/chave, ativação, TOTP, códigos de recuperação, desafio no login e desativação funcionaram. |
| Painel da família | Aprovado | Nome do responsável e nomes dos assistidos carregam; cards e atalhos funcionam. |
| Pessoas assistidas | Aprovado | Lista, detalhes, edição, materiais e histórico abriram sem erro funcional. |
| Busca de profissionais | Aprovado | Busca, visualização e seleção de profissional funcionaram; disponibilidade é respeitada. |
| Favoritos | Aprovado | Rotas e carregamento funcionam. |
| Calendário | Aprovado com falhas de UX | Regras centrais funcionam; há cache desatualizado, problemas de acessibilidade e excesso de altura. |
| Escala 12x36 | Aprovado | Alternância ativo/folga correta; folga de um turno não bloqueia o outro. |
| Duas 12x36 complementares | Aprovado | Combinam em cobertura diária de dois profissionais. Uma terceira escala na mesma faixa é bloqueada pelo backend. |
| Cobertura 24h | Aprovado | Gera blocos separados diurno/noturno e substituição guiada. Bloqueia novas escalas concorrentes. |
| Familiar em plantão | Aprovado | Identificação correta, cor própria e custo zero; resumo financeiro é atualizado. |
| Desativação isolada | Aprovado com falha de texto | Motivo é obrigatório e reativação funciona; detalhe ainda chama incorretamente o bloco de “plantão vago”. |
| Seleção múltipla e soma | Aprovado com ressalva | Soma correta; seleção permanece ativa depois de desativar/preencher bloco, o que pode confundir. |
| Publicação de oportunidade | Aprovado com falha de duplicidade | Publicar, demonstrar interesse, selecionar e confirmar funcionam. O formulário permite novo envio após interesse já registrado. |
| Negociação | Aprovado | Cenário E2E concluiu as asserções funcionais. |
| Presença/check-in/check-out | Aprovado localmente | Fluxos normal e excepcional exercitados. |
| Prontuário | Aprovado localmente | Registro ligado ao plantão foi exercitado. |
| Materiais | Aprovado localmente | Fluxo E2E concluiu as asserções funcionais. |
| Pagamento | Aprovado apenas em simulação local | Estado e reflexo financeiro funcionam; cobrança real Asaas está desativada e não foi validada. |
| Financeiro e CSV | Aprovado localmente | Pagamento sintético de R$ 120 apareceu como pendente e o CSV foi baixado. |
| Avaliações | Aprovado localmente | Rotas e fluxo vinculado ao plantão foram acessados. |
| Gestor de escala | Aprovado com requisito ausente | Filtros múltiplos e agrupamento por cuidador/cliente funcionam; exportação PDF/texto não existe. |
| Vínculo gestor–família | Aprovado | Admin criou vínculo; família alterou permissões e revogou. |
| Convite de gestor | Aprovado | Admin convidou gestor e cadastro público permaneceu bloqueado para esse perfil. |
| Contatos externos | Aprovado | Criar e excluir contato funcionaram. |
| Acesso externo temporário | Aprovado | Convite, senha incorreta, senha correta, acesso ao assistido e revogação funcionaram. |
| Notificações | Parcial | Preferência de e-mail salvou/restaurou; Web Push, e-mail transacional real e WhatsApp não foram validados. |
| Autorização por perfil | Aprovado com ruído | Usuários são redirecionados, porém páginas chegam a fazer chamadas 403 antes do redirecionamento. |
| Responsividade | Parcial | Sem rolagem horizontal, mas calendário mensal e mobile ficam longos demais. |
| Deploy online | Parcial | Serviços ativos, porém o site está atrás da proteção de equipe Netlify e o backend depende da máquina local/túnel. |

## 5. Detalhamento do Calendário

### 5.1 Regras que funcionaram

- escala 12x36 iniciada no dia 1 gerou plantões ativos nos dias 1, 3, 5 e 7;
- dias 2, 4 e 6 apareceram como folgas bloqueadas;
- folga diurna não bloqueou o turno noturno;
- plantão noturno permaneceu na data em que começou;
- familiares não geraram cobrança;
- somente necessidades reais aparecem como vagas;
- duas escalas solo complementares formaram a cobertura diária de dois profissionais;
- terceiro profissional na mesma faixa foi rejeitado no backend;
- escala 24h produziu dois blocos por dia;
- tentativa de criar 24h sobre escalas existentes apresentou substituição guiada;
- escalas sobrepostas a uma cobertura 24h ativa foram bloqueadas;
- seleção múltipla e totalização financeira deram resultados corretos;
- visualizações mensal, semanal, diária e agenda abriram e navegaram corretamente.

### 5.2 Falhas encontradas

#### Alta — dados antigos permanecem após criar/substituir escala

Após criar ou substituir uma escala, o redirecionamento volta para o calendário com dados antigos ou vazio. Uma recarga completa exibe os dados corretos. A causa mais provável é ausência de invalidação/atualização da consulta do React Query após a mutação.

Impacto: a família pode acreditar que a escala não foi criada e repetir a operação.

#### Alta — estrutura ARIA inválida na grade mensal

A auditoria Axe encontrou:

- `aria-required-children` no elemento `grid`;
- 36 ocorrências de `aria-required-parent` em linhas/células.

Impacto: leitores de tela não recebem uma estrutura de calendário válida.

#### Média — mês inteiro não cabe em uma tela

Em 1440 × 900 não existe rolagem horizontal, mas o documento ficou com aproximadamente 1.686 px de altura. Cabeçalho, resumos, alertas e configuração empurram parte do mês para fora da primeira tela. No celular de 375 px, a página chegou a aproximadamente 4.974 px.

Impacto: a visão geral prometida de cobertura mensal exige muita rolagem.

#### Média — contraste insuficiente

Foram detectadas 19 ocorrências sérias de contraste no calendário. Em outras telas, exemplos medidos incluem:

- texto `#647672` sobre fundo `#F5F2E9`: razão 4,28:1, abaixo de 4,5:1;
- selo de sucesso `#5F7F5E` sobre `#EFF2EF`: razão 3,97:1.

#### Média — seleção permanece depois de mudança do bloco

Blocos selecionados continuam selecionados após serem preenchidos por familiar ou desativados. Quantidade e horas permanecem, enquanto o valor muda para zero.

Impacto: o usuário pode interpretar incorretamente o total selecionado.

#### Média — textos e prévias inconsistentes

- bloco desativado mostra “Ninguém — plantão vago” nos detalhes;
- bloqueio por capacidade pode mostrar orientação para “cancelar contratos” mesmo quando há zero contratos e a causa é apenas exclusividade/capacidade;
- cancelar o formulário de escala volta ao mês corrente e perde o mês que estava sendo analisado.

#### Média — diálogo sem contenção adequada de foco

Ao abrir detalhes, o conteúdo do fundo permanece na árvore de acessibilidade e na ordem de foco. O diálogo deve prender o foco, restaurá-lo ao fechar e tornar o fundo inerte.

#### Baixa — plantões legados sem vínculo exibem título genérico

Registros antigos sem relação completa com assistido aparecem apenas como “Plantão”, dificultando identificação e saneamento.

## 6. Achados por prioridade

### P0 — bloqueadores antes de operação pública

#### P0.1 Callback de confirmação de e-mail incompatível

O link real do Supabase confirmou a conta e redirecionou para `/verificar-email#access_token=...&refresh_token=...`. A página lê somente `token_hash` na query string, portanto nunca apresenta “E-mail confirmado”. Além do erro de experiência, tokens permanecem na URL/histórico do navegador.

Recomendação: definir um único fluxo PKCE/OTP, configurar os templates/redirects do Supabase para devolver o formato esperado e remover imediatamente qualquer token da URL após consumo.

#### P0.2 Redefinição de senha com a mesma incompatibilidade

`ResetPasswordPage` só habilita a ação quando encontra `?token_hash=...`. O serviço do backend usa `resetPasswordForEmail` com redirect simples, que no ambiente atual entrega sessão no fragmento.

Recomendação: alinhar o template de recuperação e o callback; adicionar E2E que abre o link real recebido e conclui a troca da senha.

#### P0.3 Integrações reais desativadas

O backend online registra explicitamente:

- envio de e-mail desabilitado por feature flag;
- integração Asaas desabilitada por feature flag.

Consequência: Pix, webhook, estorno, split/repasse, wallet/KYC e e-mail transacional não foram testados de ponta a ponta e não devem ser considerados prontos.

#### P0.4 Resiliência do Redis

Em uma indisponibilidade anterior do Redis, o backend registrou repetidas falhas de conexão e caiu com:

`TypeError: Cannot read properties of null (reading 'sendCommand')` em `rate-limit-store.ts`.

Hoje o Redis `quero-cuidar-redis-online` está ativo e responde `PONG`, e o processo reiniciado permanece estável. O defeito é de recuperação durante indisponibilidade/startup race.

Recomendação: impedir que `getRedisClient()` resolva para `null`, tratar reconexão de forma atômica, definir estratégia fail-closed/fail-open consciente para rate limit e criar teste de queda/reinício do Redis.

#### P0.5 Hospedagem não autônoma

O frontend está no Netlify, mas o backend, Supabase e Redis estão na máquina local e chegam à internet por Cloudflare Tunnel. Desligar, suspender ou desconectar essa máquina interrompe o sistema.

Recomendação: antes de uso real, mover banco, backend e Redis para infraestrutura gerenciada com backup, observabilidade, atualização e alta disponibilidade.

### P1 — corrigir antes de ampliar testes com usuários

#### P1.1 Exportação de escala ausente

Não existe botão nem implementação de exportação PDF/texto na tela Escala Home Care. A única exportação localizada é o CSV financeiro.

#### P1.2 Cache do calendário após mutações

Criar/substituir escala exige recarga manual para visualizar o estado correto.

#### P1.3 Interesse duplicado

Após o cuidador manifestar interesse, o formulário e o botão continuam ativos. Um segundo envio retorna mensagem genérica: “Não foi possível acessar os plantões.”

Recomendação: bloquear novo envio, mostrar estado “Interesse enviado” e retornar erro específico/idempotente no backend.

#### P1.4 Acessibilidade do calendário

Corrigir estrutura `grid/row/gridcell`, contraste, rótulo do campo de observação/interesse e contenção de foco dos diálogos.

#### P1.5 Chamadas proibidas antes do redirecionamento

Ao abrir rotas incompatíveis com o perfil, as páginas iniciam consultas e recebem 403 antes de o guard redirecionar. Foram observadas em `/buscar`, `/pacientes`, `/calendario`, `/gestao-escalas` e `/compartilhamento-gestor`.

Impacto: ruído no console, carga desnecessária e potencial exposição de metadados de endpoints.

### P2 — melhorias de clareza e manutenção

- compactar/resumir elementos acima da grade para aproximar o mês inteiro de uma tela;
- corrigir o texto de bloco desativado;
- limpar ou recalcular seleção após mutações do bloco;
- preservar mês/data ao cancelar configuração;
- melhorar mensagem de bloqueio por exclusividade/capacidade;
- adicionar nome/assistido aos registros legados genéricos;
- definir fluxo de exclusão/anomização de conta compatível com logs de auditoria e LGPD;
- reduzir a altura da experiência mobile mantendo os dados essenciais;
- adicionar rótulo acessível ao campo de mensagem da manifestação de interesse.

## 7. Estado do ambiente online ao final

Verificações realizadas:

- serviço do backend: ativo;
- Cloudflare Tunnel: ativo;
- Redis: ativo e respondendo `PONG`;
- serviços centrais do Supabase local: ativos e saudáveis;
- `https://querocuidar.com.br/login`: HTTP 401 da proteção de equipe Netlify;
- túnel do backend: responde HTTP 403 quando chamado diretamente, conforme a proteção que exige assinatura do proxy Netlify;
- chamadas encaminhadas pelo Netlify chegaram ao backend com assinatura válida em teste anterior.

O HTTP 401 do frontend não é falha do aplicativo: é a barreira privada configurada no Netlify. No navegador de testes integrado, o login GitHub abriu sem sessão autenticada, portanto não foi possível executar toda a auditoria novamente pelo domínio público sem inserir credenciais. Os testes completos foram realizados localmente sobre o mesmo código.

Para outra pessoa testar o domínio, ela precisa estar autorizada na proteção do Netlify ou essa proteção deve ser substituída por uma estratégia de acesso de teste controlada.

## 8. O que não foi possível validar de ponta a ponta

- cobrança Pix real;
- recebimento e reprocessamento de webhook Asaas;
- estorno real;
- split e repasse;
- subconta/wallet e KYC;
- e-mail transacional via provedor externo;
- WhatsApp;
- Web Push em dispositivo real;
- comportamento com carga concorrente/alto volume;
- backup e restauração do banco;
- continuidade após reinicialização completa da máquina;
- compatibilidade ampla em Safari/Firefox reais;
- orientação completa do acesso externo, pois o paciente de teste não tinha prontuários para essa etapa.

Esses itens devem permanecer classificados como “não testados”, e não como aprovados.

## 9. Plano recomendado de correção e reteste

### Fase 1 — segurança e acesso

1. corrigir callbacks reais de confirmação e recuperação;
2. adicionar E2E que consome mensagens do Mailpit e conclui ambos os fluxos;
3. remover tokens da URL imediatamente;
4. validar exclusão/anomização de conta com tabelas de auditoria.

### Fase 2 — confiabilidade operacional

1. corrigir reconexão do Redis;
2. criar health checks separados para banco, Redis e dependências;
3. configurar monitoramento e reinício supervisionado;
4. decidir infraestrutura gerenciada para backend, banco e Redis;
5. testar backup e restauração.

### Fase 3 — calendário e gestor

1. invalidar/refazer consultas após mutações;
2. implementar exportação PDF e texto por cuidador, respeitando filtros;
3. corrigir interesse duplicado;
4. corrigir ARIA, foco e contraste;
5. refinar densidade do mês e mobile;
6. corrigir textos e preservação de contexto/data.

### Fase 4 — integrações financeiras e comunicação

1. ativar ambiente sandbox Asaas;
2. testar Pix, webhook idempotente, falha, reprocessamento, estorno e split;
3. ativar e-mail transacional e validar domínio/remetente;
4. testar notificações multicanal;
5. só então executar piloto com valores e usuários reais.

### Fase 5 — regressão final

1. repetir os 317 testes;
2. tornar a limpeza dos 12 E2E confiável;
3. zerar violações críticas/sérias de Axe;
4. executar matriz família × cuidador × técnico × enfermeiro × outro profissional × gestor × admin;
5. testar o domínio online por uma conta autorizada;
6. realizar teste de interrupção e recuperação dos serviços.

## 10. Evidências visuais

- calendário desktop: `apps/frontend/artifacts/auditoria/calendario-desktop.png`;
- calendário mobile: `apps/frontend/artifacts/auditoria/calendario-mobile.png`.

## 11. Conclusão

O núcleo do produto está implementado e grande parte da lógica de negócio exercitada respondeu corretamente, sobretudo as regras complexas de calendário e exclusividade de escalas. A recomendação é continuar em **teste interno**, corrigir primeiro autenticação por e-mail, resiliência operacional, atualização do calendário e acessibilidade, e somente depois ativar pagamentos/comunicações reais e considerar um piloto externo.

Nenhuma correção de produto foi aplicada nesta auditoria. O único arquivo criado foi este relatório; as capturas de tela de evidência permanecem na pasta de artefatos.

## 12. Atualização da rodada de correções — 10/09/2026

Após a auditoria, foram corrigidos e retestados:

- confirmação de e-mail e redefinição de senha compatíveis tanto com `token_hash` quanto com a sessão entregue no fragmento pelo template padrão do Supabase;
- remoção imediata dos tokens do endereço do navegador após o consumo;
- recuperação segura do Redis durante indisponibilidade e reconexão;
- atualização automática do calendário depois de criar ou alterar escalas e plantões;
- bloqueio e mensagem específica para manifestação de interesse duplicada;
- proteção de rotas por perfil antes da montagem das páginas e das consultas proibidas;
- semântica da grade, contenção de foco dos diálogos, rótulos e contrastes do calendário e dos estados operacionais;
- textos de blocos desativados, limpeza da seleção alterada e preservação do mês ao cancelar ou editar uma escala;
- mensagens de prévia de alteração de escala diferenciando incompatibilidade de contratos existentes;
- exportação da Escala Home Care em PDF e em mensagens individuais de texto, respeitando filtros;
- permissão mínima de leitura para o `service_role` executar o gatilho de exclusividade entre plantões e espaços;
- identificação da pessoa assistida nas listas de plantões visíveis ao profissional, sem ampliar o acesso aos demais dados do paciente;
- isolamento da porta do backend E2E para impedir que fixtures locais atinjam o ambiente online;
- health checks separados de processo (`/health/live`) e prontidão de banco/Redis (`/health/ready`);
- confirmação de e-mail e redefinição de senha validadas de ponta a ponta com os links reais recebidos no Mailpit;
- MFA validado de ponta a ponta: ativação TOTP, novo login, códigos de recuperação e remoção emergencial do fator;
- preferências de notificação, contatos externos e acesso temporário validados da criação à revogação;
- convite administrativo do gestor, definição de senha, vínculo com a família, compartilhamento seletivo e revogação validados de ponta a ponta;
- respostas `401` de endpoints públicos deixaram de acionar indevidamente a renovação de sessão, preservando a mensagem correta de credencial inválida;
- barreiras de perfil aplicadas antes da montagem das demais telas exclusivas de família, profissional e administração;
- isolamento, limpeza e remoção confiável das contas e dados sintéticos dos testes E2E.

Validação concluída nesta rodada:

- `pnpm check`: aprovado;
- 63 testes do pacote compartilhado: aprovados;
- 174 testes do backend: aprovados;
- 105 testes do frontend: aprovados;
- 18 cenários E2E: aprovados;
- lint, tipagem e build de produção: aprovados;
- contas sintéticas remanescentes no Supabase local após os testes: zero.

Continuam pendentes por dependerem de infraestrutura ou credenciais externas: Asaas real (Pix, webhook, estorno, split, repasse e KYC), e-mail por provedor externo, WhatsApp, Web Push em dispositivo real, hospedagem autônoma do backend/banco/Redis, backup/restauração e testes de carga.
