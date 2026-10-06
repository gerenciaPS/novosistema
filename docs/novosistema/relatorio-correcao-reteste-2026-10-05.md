# Correções e reteste — 05/10/2026

## Resultado

**As seis falhas do reteste de 28/09 foram corrigidas e a validação local completa passou.** Foram aprovados 353 testes unitários/de componentes, 20 cenários de navegador e 48 etapas de integração. A publicação e a homologação online permanecem pendentes.

## Escopo

Continuação das correções iniciadas em 29/09, a partir das seis falhas registradas no reteste de 28/09. As alterações anteriores da área de trabalho foram preservadas. Esta validação usa contas sintéticas no Supabase local; não houve publicação nem aplicação de migration no banco hospedado.

## Correções concluídas

1. **Compilação:** corrigidos os argumentos de tratamento de erro do detalhe de plantão e a tipagem dos filtros de URL. O erro de desistência agora aparece na interface e permite nova tentativa.
2. **Desistência profissional:** migration `20260922190000_desistencia_profissional.sql` aplicada ao banco local e sua função confirmada novamente em 05/10. O fluxo foi exercitado com backend e banco reais.
3. **Contraste e formulário:** texto do aviso de desistência corrigido, rótulo do motivo separado da ajuda e cores de texto dos botões adequadas ao tema escuro. Acessibilidade da confirmação coberta por Axe nos dois temas.
4. **Cadastro profissional:** teste adaptado à seção “Verificação e documentos”. A última falha vinha da asserção visual de 5 segundos enquanto a consulta de coordenadas pode levar até 8 segundos. O E2E agora aguarda a resposta do salvamento por até 20 segundos, exige HTTP 200 e só então verifica a interface.
5. **Limpeza de testes:** script de integração remove vínculos sintéticos de desistência e auditoria antes das contas, verifica as respostas de exclusão e só informa sucesso após concluir a limpeza. Falha de limpeza gera saída com erro. `SMOKE_API_URL` permite usar porta isolada; destinos fora de localhost são recusados.
6. **Regras de qualidade:** fixtures, lista de interessados, painel profissional e mapeamento do formulário foram divididos em unidades menores. Corrigidos limites de linhas e complexidade. O ESLint ignora relatórios temporários do Playwright para evitar uma falha de leitura enquanto o navegador recria essa pasta.

## Novas verificações de regressão

- Desistência negada à família e a outro profissional.
- Motivo inválido e ausência de confirmação bloqueiam o envio.
- Mensagem de erro da API exibida, seguida de nova tentativa bem-sucedida.
- Cancelamento persistido, motivo/antecedência registrados e uma única notificação à família.
- Repetição rejeitada sem duplicar registros.
- Pagamento confirmado encaminhado para estorno com antecedência superior a 24 horas.
- Encaminhamento para análise manual quando faltam menos de 24 horas.
- Desistência bloqueada depois do início.
- Filtros de confirmados e histórico atualizados após desistência.
- Dados de cuidador, técnico, enfermeiro e assistente preservados ao converter o perfil para edição e salvar novamente.

O teste financeiro verifica o estado de encaminhamento no banco. Não executa devolução externa de dinheiro no Asaas.

## Resultados desta rodada

- `pnpm check`: aprovado, incluindo fronteiras de segurança, lint, TypeScript, testes e build.
- Testes unitários/de componentes: **353 aprovados** — 63 compartilhados, 176 backend e 114 frontend.
- `pnpm smoke:local` com API na porta 3003: **48 etapas funcionais aprovadas**, incluindo limpeza.
- `supabase db lint --local`: nenhum erro de schema encontrado. Este comando não substitui a revisão completa do Advisor hospedado.
- Playwright completo em Chromium: **20/20 cenários aprovados**, em 2,4 minutos.
- Limpeza final: **zero contas sintéticas** com os padrões `e2e.*` e `*integracao.*` no banco local.
- `git diff --check` e formatação dos arquivos ajustados nesta retomada: aprovados.
- Site online `/login`: HTTP 401 nesta rodada.

## Recuperação do ambiente

O Docker estava desligado. Ao iniciá-lo, autenticação, API e outros containers falharam com estado antigo do runtime (`file exists`). Reiniciar o Docker não resolveu.

Foi feito um dump privado do banco local. Em seguida, `supabase stop` e `supabase start` recriaram os serviços usando os volumes preservados, sem reset do banco. A função de desistência permaneceu instalada.

O Redis apresentou o mesmo defeito. Foi recriado preservando configuração, volume e vínculo exclusivo a `127.0.0.1:6380`; respondeu `PONG`. O container antigo ficou parado como `quero-cuidar-redis-online-recovery-20261005`, para recuperação se necessária. Não executar as duas instâncias simultaneamente sobre o mesmo volume.

## Limites e próxima dependência

O acesso online ainda exige a autenticação privada do Netlify. Foi solicitada à usuária a confirmação do que aparece em seu navegador. As correções locais não equivalem a uma atualização do site publicado.

Pagamentos/repasses externos, e-mail transacional, WhatsApp, Push em dispositivo e auditoria em celular físico/Safari/Firefox continuam sem homologação nesta rodada. Não foram alteradas credenciais, integrações ou permissões da produção.

## Evidências locais

Logs em `/tmp/quero-cuidar-correcao-20261005/`: `check.log`, `lint-final.log`, `e2e.log`, `smoke.log` e `db-lint.log`. O backup privado `local-before-restart.dump` está no mesmo diretório com permissões restritas e não deve ser publicado. Arquivos temporários podem ser removidos pelo sistema; este relatório registra a síntese persistente.

## Validação online — 05/10/2026

Validação parcial em `https://querocuidar.com.br`, após autenticação manual da
proprietária na proteção privada do Netlify. Nenhum deploy foi realizado nesta etapa.

- HTTPS acessível; `www` redireciona ao domínio principal.
- A API direta rejeita requisição sem assinatura com HTTP 403.
- Login, cadastro e recuperação de senha carregam no navegador.
- Envio vazio dos três formulários apresenta `Informe um email valido`.
- Cadastro apresenta as opções de família, cuidador, técnico, enfermeiro e assistente.
- Problema confirmado: texto de aceite menciona termos de uso e política de
  privacidade sem links; a única âncora no documento do cadastro é `Entrar`.
- Recuperação de senha em viewport de 375 × 667 não apresentou transbordamento
  horizontal; botão `Enviar link` mede 40 px de altura e seletores de tema 34 px,
  abaixo da meta de 44 px do projeto.
- Console registrou um erro `MutationObserver.observe` (parâmetro não é Node),
  sem origem identificada. Não atribuído ao aplicativo sem investigação adicional.

Pendentes: autenticação na aplicação com conta de teste, áreas internas por perfil,
fluxos completos de cadastro/recuperação, plantões, calendário e financeiro.
A autenticação no Netlify libera o site, mas não autentica o usuário no Quero Cuidar.
Este resultado não equivale à aprovação de todas as funcionalidades online.
