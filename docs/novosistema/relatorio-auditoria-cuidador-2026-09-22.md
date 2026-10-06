# Auditoria funcional do perfil Cuidador — 22/09/2026

## Veredito

O fluxo principal do cuidador funciona no ambiente local isolado: cadastro, conclusão do perfil, participação em vaga, convite, negociação, aceite, check-in, prontuário, check-out, avaliação e consulta financeira não apresentaram regressão nos cenários automatizados existentes.

Isso ainda não significa que o perfil esteja pronto para operação real. Foram confirmadas três lacunas importantes de produto: o profissional não consegue editar seus dados básicos depois que conclui o cadastro; não existe fluxo para ele desistir/cancelar um plantão confirmado; e documentos enviados são tratados como automaticamente aprovados, sem validação humana ou KYC. Além disso, pagamentos/repasses e comunicações externas continuam desativados no ambiente online.

## Escopo executado

- revisão do código do commit `f5c545f`;
- simulação E2E com contas sintéticas de família e cuidador no Supabase local;
- navegador Chromium em tela móvel de 412 × 915 nos principais fluxos do cuidador;
- regressão E2E completa do sistema;
- testes unitários, de componentes e integração;
- lint, TypeScript e build de produção;
- análise do frontend, backend, regras no banco e configuração operacional online;
- leitura dos logs do backend online atual.

Nenhuma conta de cuidador foi criada na produção e nenhum pagamento real foi efetuado. Os E2E criaram e removeram os dados sintéticos no ambiente local.

## Evidências objetivas

| Verificação | Resultado |
|---|---|
| Bateria focada no cuidador | 14/14 cenários aprovados |
| Regressão E2E completa | 18/18 cenários aprovados em Chromium |
| Pacote compartilhado | 63/63 testes aprovados |
| Backend | 175/175 testes aprovados |
| Frontend | 108/108 testes aprovados |
| Total unitário/componente/integração | 346 testes aprovados |
| Lint, TypeScript e build | Aprovados |
| Cobertura de instruções | compartilhado 91,8%; backend 34,99%; frontend 44,77% |
| Backend online atual | processo ativo; acesso autenticado pelo proxy respondeu 200 nos registros atuais |
| Integrações online | Asaas, e-mail próprio, WhatsApp e mapas desativados; Web Push ativado |

## Jornada simulada

| Etapa do cuidador | Resultado | Observação |
|---|---|---|
| Registro, confirmação de e-mail e login | Aprovado localmente | Confirmação e recuperação usam Mailpit no E2E; entrega externa não foi validada nesta rodada. |
| Cadastro profissional em cinco etapas | Aprovado | Dados pessoais, endereço, experiência, referências, apresentação, valor, raio e disponibilidade foram salvos. |
| Foto, vídeo e documentos | Upload aprovado | A presença dos arquivos libera o perfil; a autenticidade não é validada. |
| Aparição na busca da família | Aprovado | Categoria, valor e disponibilidade aparecem para a família. |
| Visualização de demanda aberta | Aprovado | O cuidador enxerga horário, valor e nome da pessoa assistida. |
| Manifestação de interesse | Aprovado | Mensagem chega à família; interesse duplicado é bloqueado. |
| Convite direto e negociação | Aprovado | Aceite, recusa e limite de três rodadas sem acordo respeitam os estados. |
| Conflito de agenda | Aprovado nos testes de regra | Seleção incompatível é bloqueada no backend. |
| Reagendamento | Aprovado | A família propõe e o cuidador aceita ou mantém o horário anterior. |
| Check-in normal e excepcional | Aprovado com câmera/localização simuladas | Aprovação/recusa da exceção pela família também passou. |
| Prontuário e materiais | Aprovado | Rascunho, campos obrigatórios, consumo e alerta crítico foram exercitados. |
| Check-out e assinatura por PIN | Aprovado | Plantão, presença e prontuário chegaram ao estado finalizado. |
| Avaliação | Aprovado no caminho família → cuidador | Avaliação recebida e resposta têm testes de componente; o caminho cuidador → família não foi refeito E2E nesta rodada. |
| Financeiro | Aprovado somente com dados simulados | Resumo, extrato, projeção e CSV existem; não houve Pix, webhook ou repasse real. |
| Notificações e MFA | Aprovados localmente | TOTP e código reserva passaram. Entregas externas continuam pendentes. |

## Problemas confirmados

### P1 — O cuidador não consegue editar o perfil básico depois de concluí-lo

Ao abrir “Meu perfil”, o frontend consulta o perfil existente e encaminha qualquer perfil profissional diretamente para a etapa de mídias/documentos. O formulário com nome, telefone, endereço, experiência, valores, raio e disponibilidade não é repopulado nem disponibilizado para edição.

Consequências:

- telefone e endereço podem ficar desatualizados;
- valor por hora/plantão não pode ser alterado;
- raio e dias disponíveis não podem ser corrigidos;
- formação, experiência e referências não podem ser mantidas pelo próprio cuidador.

Correção recomendada: separar “Dados profissionais” de “Verificação e documentos”, carregar os dados atuais no formulário e permitir salvar alterações com trilha de auditoria. Mudanças sensíveis, como CPF, conselho e documentos, devem ter fluxo próprio de revalidação.

### P1 — Não existe desistência/cancelamento pelo cuidador

O botão e o endpoint de cancelamento aceitam somente a família. Depois de aceitar um plantão, o cuidador pode responder a uma proposta de reagendamento, mas não consegue informar que não poderá comparecer nem iniciar um cancelamento contratual.

Consequências:

- a família pode acreditar que a cobertura continua confirmada;
- não há motivo, antecedência, notificação nem reabertura automática da vaga;
- não existe aplicação transparente de política de cancelamento ou impacto na reputação.

Correção recomendada: criar “Solicitar cancelamento/desistência” para o profissional, exigindo motivo e confirmação. O backend deve calcular antecedência, registrar auditoria, aplicar as regras financeiras/reputacionais, notificar a família e reabrir a necessidade de cobertura sem apagar o histórico.

### P1 — Arquivo enviado é tratado como documento aprovado

Os documentos profissionais têm status padrão `auto_aprovado`. Foto e vídeo também liberam o cadastro pela presença do arquivo. A tela informa que as “verificações obrigatórias” foram concluídas, embora não exista validação de autenticidade, revisão administrativa ou KYC.

Consequência: um arquivo incorreto, ilegível ou pertencente a outra pessoa pode liberar o profissional na busca.

Correção recomendada: separar os estados `não enviado`, `enviado`, `em análise`, `aprovado` e `rejeitado`; impedir publicação antes da aprovação; oferecer fila administrativa; validar CPF/identidade e, para técnicos/enfermeiros, situação do conselho. A tela não deve chamar upload concluído de “verificação concluída”.

### P1 — Pagamento e repasse real ao cuidador estão inoperantes no ambiente online

As flags atuais são `ASAAS_ENABLED=false`, `EMAIL_ENABLED=false`, `WHATSAPP_ENABLED=false` e `MAPS_ENABLED=false`. O financeiro calcula e exibe dados, mas Pix real, webhook, estorno, split/repasse, Wallet/KYC e comunicações externas não foram executados.

Correção recomendada: manter indisponível para dinheiro real até configurar sandbox do Asaas, subconta/Wallet/KYC, webhooks idempotentes, estorno e conciliação. Depois, executar testes completos em homologação antes de ativar produção.

## Pontos inadequados ou que precisam melhorar

### P2 — Painel profissional não mostra o que promete

O texto diz que o profissional acompanhará “próximas atividades”, mas a tela inicial mostra apenas perfil e segurança. O nome do profissional também não aparece no card, porque a consulta do perfil na página inicial é habilitada somente para famílias.

Melhoria: incluir nome, pendências, próximo plantão, convite aguardando resposta, plantão em andamento, valor previsto na semana e ações de check-in/prontuário.

### P2 — Plantões estão em uma lista única, sem agenda do cuidador

Demandas abertas, convites, negociações, confirmados, em andamento e concluídos aparecem juntos numa lista cronológica simples. Não há calendário do profissional, abas por estado, filtros por período/status ou destaque de ação urgente.

Melhoria: criar “Minha agenda” com visão semanal/mensal e separar “Vagas abertas”, “Convites”, “Confirmados”, “Em andamento” e “Histórico”. A listagem deve oferecer busca, filtros e paginação.

### P2 — Disponibilidade é pouco flexível

O cadastro permite selecionar vários dias, porém aplica o mesmo horário a todos. Não permite dois intervalos no mesmo dia, horários diferentes por dia, indisponibilidade em uma data específica, férias ou bloqueios temporários.

Melhoria: agenda de disponibilidade recorrente por dia e exceções por data, com aviso claro de conflitos. Essa área precisa ser editável depois do cadastro.

### P2 — Demanda aberta expõe o nome completo da pessoa assistida

O E2E confirma que um cuidador ainda não contratado vê o nome completo da pessoa assistida ao consultar uma vaga aberta. Embora facilite identificar o plantão, isso amplia exposição de dado pessoal antes de existir vínculo.

Melhoria: antes da confirmação, mostrar apenas primeiro nome e inicial, faixa etária, região aproximada e necessidades estritamente necessárias. Liberar endereço e demais dados somente ao profissional confirmado e no momento operacional adequado.

### P2 — Comunicações externas ainda não garantem avisos operacionais

Notificações internas funcionam. E-mail próprio e WhatsApp estão desativados. Web Push está ativo, mas não foi comprovado num aparelho real e existem registros históricos de falha com mensagem genérica “erro desconhecido”.

Melhoria: instrumentar erros com código útil, testar inscrição e entrega em dispositivo, adicionar retentativa/monitoramento e definir canal de contingência para convite, confirmação, alteração e cancelamento.

### P2 — Testes de dispositivo e navegador ainda são insuficientes

Câmera, microfone e geolocalização foram simulados em Chromium. Isso valida a aplicação, mas não as permissões reais de Safari/iPhone, Chrome/Android, baixa conectividade, câmera bloqueada ou precisão ruim do GPS.

Melhoria: matriz em aparelhos reais, incluindo negação e revogação de permissão, retomada do formulário, upload lento, modo offline e check-in na borda do raio permitido.

### P3 — Textos e acessibilidade ainda precisam de revisão ampla

Há muitos textos sem acentuação (“Plantoes”, “Seguranca”, “Nao”) e Axe foi executado apenas em alguns pontos do fluxo. Não houve varredura completa com teclado, leitor de tela, Safari e Firefox.

Melhoria: revisão de conteúdo em português, auditoria WCAG de todas as telas do cuidador e testes de foco/teclado em diálogos e formulários longos.

## O que não apresentou falha nesta rodada

- autenticação, logout, MFA e proteção de rotas;
- cadastro completo do cuidador em celular;
- bloqueio de perfil incompleto fora da busca;
- busca familiar e elegibilidade do profissional;
- interesse em demanda e bloqueio de duplicidade;
- convite direto, aceite, recusa e negociação;
- conflito de agenda;
- reagendamento consentido;
- check-in/out, exceções, prontuário e materiais;
- finalização, avaliação e financeiro simulado;
- ausência de overflow horizontal nos cenários móveis verificados;
- lint, tipos e build de produção.

## Ordem recomendada de correção

1. Permitir edição segura dos dados e da disponibilidade do profissional.
2. Implementar desistência/cancelamento do cuidador com notificação e regras financeiras.
3. Substituir autoaprovação de documentos por verificação real e estados de análise.
4. Criar painel e agenda operacional do cuidador, com filtros e ações urgentes.
5. Reduzir a exposição de dados da pessoa assistida antes da contratação.
6. Configurar e homologar Asaas, e-mail, WhatsApp e Web Push em ambiente seguro.
7. Executar matriz real de câmera, localização, navegador e acessibilidade.

## Limite desta conclusão

O núcleo está estável nos testes locais, mas não é correto afirmar que “100% está pronto”. O ambiente online permanece privado pelo Netlify e dependente do backend/Redis executados neste Mac. A operação financeira e as mensagens externas não estão habilitadas. Para um piloto real com cuidadores, os três itens P1 de produto e a homologação das integrações devem ser resolvidos primeiro.
