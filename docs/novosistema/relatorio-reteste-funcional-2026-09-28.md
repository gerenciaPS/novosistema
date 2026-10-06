# Reteste funcional — 28/09/2026

> Atualização de 05/10/2026: as falhas locais abaixo foram corrigidas e o reteste passou. Consulte [o relatório de correções](relatorio-correcao-reteste-2026-10-05.md). O conteúdo a seguir preserva o diagnóstico original.

## Resultado

**Reprovado para publicação no estado atual.** A suíte unitária passa, mas a compilação de produção falha e dois cenários de navegador não passam. A desistência profissional depende de uma função ausente no banco local.

Código avaliado: base `f5c545f` com as alterações já presentes na área de trabalho. Nenhum código funcional, teste ou migration foi alterado nesta rodada. Testes com contas sintéticas em Supabase local, backend E2E na porta 3002, frontend 5175 e backend de integração 3003.

## Verificações executadas

| Verificação | Resultado |
|---|---|
| Fronteiras de uso de service_role | Aprovado |
| Lint | Reprovado: arquivo de testes com 321 linhas contáveis, limite 320 |
| TypeScript | Reprovado: dois erros no frontend |
| Testes compartilhados | 63 aprovados |
| Testes backend | 176 aprovados |
| Testes frontend | 108 aprovados |
| Total unitário/componente | **347 aprovados** |
| Build | Backend e compartilhado aprovados; frontend reprovado |
| Playwright Chromium | **16 aprovados, 2 reprovados**, 18 executados |
| Integração com banco local (smoke) | **48 etapas funcionais aprovadas**; limpeza automática falhou para duas contas |
| Cobertura de instruções | Compartilhado 91,82%; backend 35,00%; frontend 44,14% |
| Limpeza após intervenção | Zero contas `e2e.*` e zero das duas contas residuais desta rodada |
| Site online `/login` | HTTP 401, acesso autenticado não validado |

O smoke foi executado a partir de uma cópia temporária, alterando somente a porta da API para 3003 e a resolução do pacote frontend. O script original usa a porta 3000 fixa. As duas contas residuais foram removidas com o auxiliar de limpeza existente nos E2E, que também remove os eventos sintéticos de auditoria associados.

## Falhas e causas

### 1. P1 — Versão de produção não compila

- `apps/frontend/src/modules/plantoes/PlantaoDetailPage.tsx:133`: `getApiErrorMessage` recebe três argumentos, mas aceita dois. `desistirMutation.error` foi separado dos outros erros por vírgula em vez de compor a seleção do erro. Além de impedir o build, isso pode prejudicar a mensagem de falha da ação.
- `apps/frontend/src/modules/plantoes/PlantoesListPage.tsx:90`: o filtro inferido como `string | undefined` é passado a `setSearchParams`, que não aceita esse objeto nessa tipagem.

Ambos os erros foram reproduzidos no typecheck e no build.

### 2. P1 — Desistência profissional sem função no banco local

`PlantoesService.desistir` chama `desistir_meu_plantao`. A consulta ao catálogo `pg_proc` encontrou **zero funções com esse nome**. Existe uma migration pendente na área de trabalho: `supabase/migrations/20260922190000_desistencia_profissional.sql`.

A nova ação não está operacional neste banco. O teste de rota aprovado usa serviço simulado e não comprova a execução da função real. É necessário aplicar e validar a migration no ambiente de teste e exercitar desistência, permissões, notificações e efeitos financeiros. O estado dessa migration no banco online não foi consultado.

### 3. P2 — Contraste insuficiente no aviso de desistência

O E2E `agendamento-futuro.e2e.spec.ts` chegou à verificação final de acessibilidade e falhou em `color-contrast`, impacto `serious`.

Texto: “Avise a família o quanto antes para que ela possa reorganizar a cobertura.” Componente `PlantaoProfessionalCancellation.tsx`, parágrafo com `text-text-muted` sobre `bg-danger/5`. Contraste medido: **4,4:1**, mínimo esperado **4,5:1**. As verificações anteriores de reagendamento e recorrência foram alcançadas sem erro.

### 4. P2 — Teste de conclusão do perfil incompatível com a tela atual

O E2E `profissional-busca.e2e.spec.ts:122` espera “Perfil profissional completo” após recarregar. A evidência do navegador mostra “Editar dados profissionais”, com botão “Verificação e documentos”. O componente inicia a seção em `dados` e permite acessar a verificação pela outra seção.

Isso comprova uma divergência entre o teste e a navegação atual; não comprova que o cadastro foi perdido. A parte posterior desse cenário, que busca o profissional como família, não foi executada. A busca e os favoritos pela API passaram no smoke. É necessário alinhar o comportamento esperado e completar novamente o cenário de navegador.

### 5. P2 — Script de integração informa sucesso apesar de falhar na limpeza

As 48 etapas passaram, mas a exclusão de profissional e família retornou HTTP 500. O PostgreSQL confirmou referências em `escala_auditoria` pelas chaves `escala_auditoria_profissional_id_fkey` e `escala_auditoria_familia_id_fkey`.

O script imprimiu `ok: true` e saiu com código 0 apesar dessas falhas. A limpeza foi concluída nesta rodada usando o auxiliar E2E existente. O script precisa usar a mesma limpeza e sinalizar erro caso deixe resíduos.

### 6. P3 — Limite de linhas no arquivo de testes

`apps/backend/src/modules/plantoes/__tests__/plantoes.routes.test.ts`: 321 linhas contáveis para limite de 320 (`max-lines`). Esse erro interrompe `pnpm check` antes das demais etapas; por isso testes, typecheck e build foram executados separadamente.

## Cobertura funcional desta rodada

| Área | Evidência e resultado |
|---|---|
| Login, logout, autorização e telas móveis | E2E aprovado, incluindo iPhone SE e Pixel simulados |
| Cadastro, confirmação de e-mail, recuperação de senha e MFA | E2E local aprovado; e-mail recebido no serviço local |
| Família e assistidos | E2E e integração aprovados; CRUD, fotos privadas, medições e transferência consentida |
| Perfil profissional | Testes de componentes e integração aprovados; cenário de navegador interrompido na confirmação após recarregar |
| Busca e favoritos | Integração aprovada; trecho de busca no cenário de navegador interrompido não executado |
| Calendário e gestão de escala | E2E aprovados para cenários existentes, incluindo convite/vínculo de gestor e download PDF |
| Plantões, interesse, seleção e negociação | E2E e integração aprovados |
| Reagendamento e recorrência | Integração aprovada; cenário E2E falhou na acessibilidade final |
| Desistência do profissional | Teste de rota simulado aprovado, função real ausente no banco local |
| Presença e exceções | E2E e integração aprovados |
| Prontuário, anexos e modelos | E2E e integração aprovados |
| Materiais, consumo e alertas | E2E e integração aprovados |
| Pagamentos, financeiro e avaliação | Fluxos locais/simulados aprovados; nenhuma transação externa real |
| Notificações, preferências, contatos e acesso temporário | E2E e integração aprovados, incluindo Realtime e revogação |

## Limites

Esta rodada não certifica todas as variantes do produto. Pagamentos Asaas, e-mail transacional e WhatsApp estão desativados no ambiente local; entrega externa, Push em dispositivo, Safari/Firefox, celular físico e operação autenticada online não foram validados. A consulta pública ao site respondeu HTTP 401. Não houve alteração de dados reais ou configuração de produção.

O download PDF tem cobertura E2E, mas o conteúdo visual do PDF não recebeu nova inspeção nesta rodada. A cobertura unitária limitada e os dois E2E interrompidos impedem declarar todas as funcionalidades aprovadas.

## Evidências

Logs desta rodada em `/tmp/quero-cuidar-reteste-20260928/`: `check.log`, `unit.log`, `types.log`, `build.log`, `e2e.log`, `coverage.log` e `smoke.log`.

Screenshots, contexto e traces dos dois cenários reprovados em `apps/frontend/test-results/`. Esses artefatos podem ser substituídos na próxima execução dos testes.
