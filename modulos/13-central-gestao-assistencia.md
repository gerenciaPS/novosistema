# Módulo 13 — Central de Gestão da Assistência (Calendário)

> Status: 🟡 Em desenvolvimento — Etapas A e B disponíveis para homologação
> Última atualização: 2026-07-30

---

## 1. Objetivo

Transformar o calendário no centro operacional do Quero Cuidar. A família deve conseguir organizar
e acompanhar praticamente toda a assistência de uma pessoa assistida a partir desta central, sem
precisar montar a operação navegando por telas desconectadas.

O módulo não é um calendário decorativo nem uma simples visualização de datas. Ele reúne:

- planejamento da cobertura necessária;
- criação e manutenção de escalas;
- plantões vagos, convidados, confirmados, em execução e concluídos;
- identificação dos profissionais e da origem do vínculo;
- acesso rápido aos módulos operacionais de cada plantão;
- projeção e acompanhamento financeiro;
- alertas de horários sem cobertura;
- navegação mensal, semanal, diária e cronológica.

No MVP, o ator gestor é a família. A estrutura deve permitir a futura entrada de empresas de home
care sem misturar dados, permissões ou responsabilidades entre organizações.

---

## 2. Princípios obrigatórios

1. **Um calendário por pessoa assistida** — o contexto do paciente fica sempre explícito.
2. **Backend e banco são a fonte da verdade** — datas, status, cobertura e valores não são
   calculados a partir de `localStorage` nem de mocks.
3. **Cobertura planejada é diferente de plantão criado** — somente um período previsto no plano de
   cobertura pode ser classificado como descoberto.
4. **Interesse não confirma** — a família continua escolhendo o profissional.
5. **Recorrência não elimina consentimento** — copiar ou repetir uma escala nunca confirma um
   profissional automaticamente em novas ocorrências.
6. **Ações em lote são transacionais** — ou todas as ocorrências válidas são criadas, ou nenhuma é.
7. **Financeiro conciliável** — cada total deve ser explicável pelos plantões e pagamentos que o
   compõem.
8. **Cor nunca é o único indicador** — status também usa texto e ícone acessível.
9. **Privacidade por padrão** — a grade exibe apenas os dados necessários para operar a assistência.
10. **Mobile é agenda, desktop é gestão** — no celular, a prioridade é a próxima ação; no desktop,
    a visão ampla da cobertura.

---

## 3. Contextos e navegação

### 3.1 Entrada principal

A navegação autenticada deve oferecer **Calendário** como item principal. Ao entrar:

- família com uma pessoa assistida abre diretamente o calendário dela;
- família com mais de uma pessoa escolhe a pessoa assistida em seletor persistente na tela;
- família sem pessoa assistida recebe orientação para concluir o cadastro;
- profissional abre a própria agenda, limitada aos plantões dos quais participa;
- empresa de home care, quando o módulo for liberado, seleciona organização, paciente e equipe.

### 3.2 Rotas previstas

| Rota                                  | Uso                                                |
| ------------------------------------- | -------------------------------------------------- |
| `/calendario`                         | Redireciona para o contexto permitido mais recente |
| `/pacientes/:pacienteId/calendario`   | Central operacional da pessoa assistida            |
| `/agenda`                             | Agenda pessoal do profissional autenticado         |
| `/pacientes/:pacienteId/escalas/nova` | Criação assistida de plano/escala                  |

A URL preserva o período e a visão selecionados para permitir voltar ao mesmo contexto:

```text
/pacientes/:pacienteId/calendario?visao=mes&data=2026-08-01
```

---

## 4. Visões do calendário

### 4.1 Mensal

- Exibe todos os dias do mês, incluindo os dias de borda necessários para completar as semanas.
- Permite navegar por qualquer mês e ano.
- Cada célula mostra plantões, lacunas de cobertura e resumo diário compacto.
- Dias com muitos eventos mostram os prioritários e uma ação “ver mais”.
- O cabeçalho mantém pessoa assistida, mês, filtros e ação de criar escala.

### 4.2 Semanal

- Semana de segunda-feira a domingo.
- Grade horária com plantões posicionados por início e fim.
- Plantões noturnos atravessam visualmente a meia-noite sem serem duplicados como dois contratos.
- Sobreposições e lacunas ficam evidentes.

### 4.3 Diária

- Linha do tempo completa do dia.
- Mostra trocas de turno, intervalos sem cobertura e ações operacionais do plantão atual.
- Prioriza check-in, check-out, prontuário e pendências que exigem decisão.

### 4.4 Agenda

- Lista cronológica, agrupada por data.
- Visão padrão em telas pequenas.
- Deve manter os mesmos filtros, status, valores e ações disponíveis nas demais visões.

### 4.5 Navegação temporal

- anterior, próximo e “Hoje”;
- seletor direto de mês e ano;
- preservação da visão ao trocar a pessoa assistida;
- intervalo consultado sempre explícito e limitado no backend;
- fuso horário da pessoa assistida aplicado a todas as datas.

---

## 5. Plano de cobertura e escalas

### 5.1 Conceito de cobertura

O calendário precisa conhecer não apenas os plantões existentes, mas **quando a família deseja que
haja assistência**. Esse planejamento forma o plano de cobertura da pessoa assistida.

Exemplo:

```text
Necessidade: segunda a sexta, 07:00–19:00
Plantão confirmado: segunda, 07:00–19:00
Resultado: segunda coberta; terça a sexta descobertas
```

Um dia sem plano de cobertura não deve aparecer como erro ou vaga.

### 5.2 Durações flexíveis

O sistema aceita, entre outras combinações:

- 07:00–19:00;
- 19:00–07:00 do dia seguinte;
- 24 horas;
- períodos de poucas horas;
- horários diferentes por dia da semana;
- mais de um turno no mesmo dia.

Plantões continuam limitados a 24 horas por ocorrência. Cobertura contínua superior a 24 horas é
dividida em ocorrências auditáveis.

### 5.3 Recorrências necessárias

O construtor de escala deve oferecer:

- todos os dias;
- segunda a sexta;
- somente finais de semana;
- um ou mais dias específicos da semana;
- datas escolhidas manualmente;
- repetição semanal, quinzenal ou a cada quatro semanas;
- exceções: incluir ou remover datas específicas.

Toda recorrência exige data final ou quantidade máxima de ocorrências. Antes de salvar, a família
vê uma prévia com:

- datas e horários que serão gerados;
- quantidade de plantões;
- total de horas;
- custo previsto;
- conflitos de agenda;
- alertas trabalhistas;
- datas que não puderam ser incluídas e respectivos motivos.

### 5.4 Modos de escala

Os modos já aprovados continuam válidos:

| Modo        | Comportamento na central                                                   |
| ----------- | -------------------------------------------------------------------------- |
| Inteligente | Aplica limites de risco e prioriza profissionais elegíveis/favoritos       |
| Livre       | Permite flexibilidade com alertas e aceite explícito quando necessário     |
| Rápida      | Dispara a oportunidade para profissionais elegíveis sem seleção automática |
| Customizada | Permite regras, dias, horários e seleção manual definidos pela família     |

O padrão de recorrência (dias e horários) e o modo de escala (como buscar/selecionar profissionais)
são conceitos diferentes e devem aparecer em etapas separadas do formulário.

### 5.5 Exclusividade 12x36

- duas escalas solo da mesma faixa e mesma alternância são conflito;
- duas escalas solo complementares são combinadas transacionalmente em uma única cobertura com
  dois profissionais;
- as antigas folgas complementares viram espaços ativos da cobertura combinada;
- uma faixa solo admite um profissional confirmado e uma faixa dupla admite dois;
- candidatos não confirmados não ocupam posição, mas a confirmação do terceiro é recusada pelo
  banco;
- diurno e noturno podem coexistir quando não há sobreposição real de intervalos.

### 5.6 Substituição guiada por cobertura 24 horas

A cobertura 24 horas é exclusiva durante sua vigência. Quando já existem escalas, o backend gera
uma prévia com configurações, espaços, plantões, profissionais e valor afetado. A família confirma
explicitamente os IDs apresentados. Se a prévia mudar, a confirmação expira. Plantões contratados
impedem a conclusão até serem cancelados pelo fluxo contratual, com notificações e regras
financeiras aplicáveis. Somente depois os espaços futuros antigos são removidos, as escalas são
encerradas e a cobertura 24 horas é criada atomicamente.

---

## 6. Plantões exibidos na grade

Cada plantão mostra, conforme o espaço disponível:

- horário de início e fim;
- nome ou estado de busca do profissional;
- categoria: cuidador, técnico de enfermagem ou enfermeiro;
- status oficial;
- indicador de origem/vínculo do profissional;
- valor previsto ou situação financeira resumida;
- alerta de ação pendente.

No modo mensal compacto, horário e status têm prioridade. Os demais dados aparecem no painel de
detalhes acessível por clique, toque ou teclado.

### 6.1 Estados visuais

| Estado apresentado       | Fonte oficial                                                               |
| ------------------------ | --------------------------------------------------------------------------- |
| Vago                     | Plantão `vago` sem profissional selecionado                                 |
| Convite enviado          | Plantão/convite enviado e ainda não respondido                              |
| Aguardando resposta      | Convite, negociação, recorrência ou reagendamento pendente                  |
| Profissional selecionado | Interesse escolhido pela família, antes de todas as confirmações aplicáveis |
| Confirmado               | Plantão `agendado` com profissional confirmado                              |
| Em andamento             | Plantão `em_andamento` após check-in válido                                 |
| Finalizado               | Plantão `finalizado` após check-out e prontuário                            |
| Cancelado                | Plantão `cancelado`                                                         |
| Expirado/sem acordo      | Estado terminal correspondente, quando aplicável                            |

O frontend não combina estados por conta própria. O endpoint do calendário retorna o estado visual
derivado, juntamente com o estado oficial e a pendência que o justifica.

---

## 7. Identificação do profissional

A família deve distinguir facilmente:

- **Favorito** — profissional marcado pela família;
- **Já atendeu** — possui plantão anterior finalizado com aquela pessoa assistida;
- **Rede própria** — profissional cadastrado e vinculado privadamente pela família;
- **Plataforma** — profissional encontrado pelo marketplace Quero Cuidar.

As categorias usam ícone, rótulo acessível e tratamento visual consistente. Um profissional pode
ter mais de um indicador, por exemplo “Favorito” e “Já atendeu”.

Profissional de rede própria também precisa ter conta, aceitar o vínculo e cumprir as permissões de
acesso. A classificação nunca permite cadastrar uma pessoa silenciosamente nem contornar o aceite
do profissional.

---

## 8. Gestão da cobertura

### 8.1 Lacunas

O backend compara os blocos esperados do plano de cobertura com plantões ativos. Uma lacuna contém:

- início e fim descobertos;
- duração;
- pessoa assistida;
- motivo, quando conhecido (vago, cancelamento, convite sem resposta, conflito);
- urgência calculada pelo tempo restante até o início;
- ação recomendada.

### 8.2 Destaques

- lacuna futura: destaque de atenção;
- lacuna em menos de 12 horas: destaque urgente;
- plantão aguardando decisão: destaque de pendência;
- plantão confirmado: destaque positivo;
- cancelado/expirado: visual terminal sem esconder o histórico.

Filtros rápidos:

- somente sem cobertura;
- aguardando resposta;
- confirmados;
- em andamento;
- concluídos;
- cancelados;
- por profissional;
- por categoria profissional.

### 8.3 Indicadores de cobertura

Para o período exibido:

- horas planejadas;
- horas cobertas;
- horas descobertas;
- percentual de cobertura;
- quantidade de lacunas;
- próxima lacuna crítica.

---

## 9. Resumo financeiro integrado

O calendário apresenta projeções operacionais sem substituir o extrato financeiro detalhado.

### 9.1 Totais

- custo diário;
- custo da semana (segunda a domingo);
- custo do mês;
- total de horas contratadas;
- quantidade de plantões;
- valor previsto por profissional;
- valor total previsto da assistência;
- total pendente;
- total pago;
- total estornado.

### 9.2 Regras de cálculo

- projeção considera plantões vigentes do intervalo e exclui cancelados/expirados;
- plantão vago pode compor projeção quando já possui valor previsto;
- valor negociado e aceito substitui o valor inicial;
- valores pagos, pendentes e estornados vêm de `pagamentos`;
- cada total retorna os IDs que o compõem para permitir conciliação;
- arredondamento monetário ocorre no backend, em centavos;
- plantão que cruza a meia-noite aparece como um contrato, mas o custo diário é distribuído
  proporcionalmente pelas horas de cada data;
- totais usam o fuso da pessoa assistida e não o relógio do dispositivo;
- alterações, cancelamentos e estornos invalidam os resumos imediatamente.

### 9.3 Apresentação

- painel lateral no desktop;
- resumo recolhível no mobile;
- total do período sempre identifica se é **previsto**, **pendente**, **pago** ou **estornado**;
- acesso ao extrato completo mantém paciente e período como filtros quando possível.

### 9.4 Valores por bloco e seleção

- todo bloco possui ícone de valor;
- a preferência familiar `sempre` mostra o número e `sob_demanda` revela por hover, foco ou toque;
- seleção múltipla soma valores oficiais e horas dos IDs carregados;
- folga, familiar e desativação possuem valor zero;
- antes de qualquer ação persistente em lote, o backend recalcula a seleção.

Blocos com `coberturaPendente=true` recebem borda vermelha, texto e ícone. Isso inclui vaga,
convite, seleção ou confirmação ainda pendente. Confirmado, familiar, folga e desativado não
recebem essa borda.

---

## 10. Ações rápidas

Diretamente na central, conforme status e permissão:

- criar plantão;
- editar data, horário ou valor de plantão futuro;
- cancelar plantão;
- duplicar plantão;
- copiar programação para outras datas;
- repetir a programação para uma semana ou mês;
- convidar profissional;
- abrir demanda para preencher vaga;
- responder pendência;
- abrir detalhes do plantão.

### 10.1 Regras das ações em lote

- antes de confirmar, sempre mostrar prévia com impacto operacional e financeiro;
- plantões passados ou em andamento não podem ser sobrescritos;
- pagamento, check-in, prontuário, avaliação e auditoria nunca são duplicados;
- copiar um plantão com profissional cria convite/solicitação de recorrência, não confirmação;
- conflitos são validados para todas as ocorrências antes da gravação;
- uma chave de idempotência impede duplicação por clique repetido;
- cancelamento em lote informa individualmente valores e política de estorno;
- o histórico registra ator, data, origem e conjunto afetado.

Arrastar e soltar pode ser adicionado no desktop, mas nunca será a única forma de editar. Deve
existir alternativa completa por teclado e formulário.

---

## 11. Integração com os demais módulos

Ao selecionar um plantão, a central abre um painel de contexto com links permitidos para:

- dados da pessoa assistida;
- detalhes e histórico do plantão;
- profissional e reputação;
- interessados, convite e negociação;
- reagendamento e recorrência;
- check-in e check-out;
- solicitação de presença excepcional;
- prontuário do plantão;
- materiais consumidos;
- pagamento e estorno;
- notificações relacionadas;
- avaliação, quando liberada.

A central apenas orquestra. As regras críticas continuam pertencendo aos módulos de origem.

---

## 12. Contrato de dados proposto

### 12.1 Estruturas novas ou evoluídas

| Estrutura                              | Responsabilidade                                                        |
| -------------------------------------- | ----------------------------------------------------------------------- |
| `escalas_assistencia`                  | Regra, vigência, tipo e configuração da cobertura                       |
| `espacos_escala`                       | Ocorrências esperadas, inclusive vaga, familiar, desativação e folga    |
| `escala_participantes`                 | Limite e vigência dos profissionais confirmados por faixa               |
| `coberturas_familiares_espaco`         | Familiar responsável sem contrato ou cobrança                           |
| `observacoes_espaco_escala`            | Observação atual e histórico substituído                                |
| `preferencias_calendario`              | Exibição dos valores por família                                        |
| `operacoes_escala`                     | Combinação 12x36 e substituição confirmada por cobertura 24h            |
| `auditoria_espacos_escala`             | Ator e estados anteriores/novos das mudanças                            |
| `plantoes` existente                   | Contrato operacional associado opcionalmente pelo `espaco_escala_id`    |
| `pagamentos` existente                 | Estado financeiro conciliado por plantão                                |

Todas as tabelas novas devem nascer com RLS, índices do período consultado, auditoria e ownership
explícito. A modelagem final pode ajustar nomes, mas não pode eliminar a separação entre cobertura
esperada e plantões contratados.

### 12.2 Resposta agregada do calendário

O endpoint deve retornar, em uma leitura consistente:

```text
contexto da pessoa assistida
intervalo e fuso
blocos de cobertura esperada
plantões do intervalo
estado visual e pendência de cada plantão
lacunas calculadas
resumo de cobertura
resumo financeiro
filtros disponíveis
```

Não retornar prontuário, documento, endereço completo ou dado clínico sensível na carga inicial.

---

## 13. Endpoints previstos

| Método | Endpoint                                                          | Finalidade                                |
| ------ | ----------------------------------------------------------------- | ----------------------------------------- |
| GET    | `/api/v1/pacientes/:id/calendario?inicio=&fim=&visao=`            | Carga agregada do período                 |
| GET    | `/api/v1/agenda?inicio=&fim=`                                     | Agenda do profissional                    |
| POST   | `/api/v1/pacientes/:id/escalas/previa`                            | Expande regras e calcula impacto sem gravar |
| POST   | `/api/v1/pacientes/:id/escalas`                                   | Cria plano e ocorrências de forma atômica |
| PUT    | `/api/v1/pacientes/:id/escalas/:escalaId`                         | Altera a sequência inteira permitida      |
| GET    | `/api/v1/calendario/preferencias`                                 | Consulta a exibição dos valores           |
| PATCH  | `/api/v1/calendario/preferencias`                                 | Atualiza a exibição dos valores           |
| POST   | `/api/v1/plantoes/:id/duplicar`                                   | Duplica dados operacionais permitidos     |
| POST   | `/api/v1/pacientes/:id/escalas/copiar`                            | Copia programação para datas informadas   |
| GET    | `/api/v1/pacientes/:id/calendario/resumo-financeiro?inicio=&fim=` | Conciliação do período                    |

Os schemas compartilhados devem limitar intervalos, quantidade de ocorrências e tamanho das ações
em lote. O backend rejeita intervalos excessivos em vez de carregar toda a história do paciente.

---

## 14. Permissões e privacidade

### Família

- acessa apenas pessoas assistidas sob sua responsabilidade;
- cria e administra planos e plantões permitidos;
- vê valores brutos e situações de cobrança;
- acessa dados operacionais conforme o vínculo.

### Profissional

- vê somente seus próprios plantões e oportunidades autorizadas;
- não vê o calendário completo da família nem valores de outros profissionais;
- vê seus valores bruto, taxa e líquido quando aplicável;
- não descobre lacunas privadas fora do fluxo de oportunidades.

### Empresa futura

- toda consulta inclui organização e escopo de função;
- operador não acessa outra organização;
- implantação depende de `FEATURE_EMPRESAS` e módulo próprio de permissões.

Toda ação em lote, mudança de cobertura e acesso financeiro gera auditoria. URLs e logs não devem
expor nomes, dados clínicos, tokens ou documentos.

---

## 15. Concorrência, tempo e consistência

- datas são armazenadas com timezone e exibidas no fuso da pessoa assistida;
- plantão noturno preserva início, fim e duração ao atravessar dias/meses;
- criação em lote usa transação e bloqueio de conflito de agenda;
- aceite concorrente de profissionais não pode preencher a mesma vaga duas vezes;
- respostas incluem versão/`atualizadoEm` para detectar edição simultânea;
- atualização do calendário invalida cache de plantões, cobertura e financeiro relacionados;
- Realtime pode atualizar a tela, mas uma reconciliação HTTP confirma o estado oficial;
- alteração de pagamento ou presença nunca depende de atualização otimista definitiva.

---

## 16. Experiência responsiva e acessível

### Desktop

- visão mensal/semanal com grade;
- filtros e resumo financeiro visíveis;
- painel lateral de detalhes sem perder o contexto do período;
- densidade ajustável quando houver muitos plantões.

### Mobile

- agenda cronológica como padrão;
- alternância para dia/semana/mês sem grade ilegível;
- pessoa assistida e próxima pendência sempre visíveis;
- ações primárias ao alcance do polegar;
- nenhum fluxo depende de hover ou arrastar.

### Acessibilidade

- navegação completa por teclado;
- foco visível e retorno de foco ao fechar detalhes;
- nomes acessíveis incluem data, horário, profissional e status;
- cores atendem WCAG AA e são acompanhadas por texto/ícone;
- anúncios para atualizações críticas recebidas em tempo real;
- alternativa tabular/lista para a grade visual.

---

## 17. Casos de uso principais

### Caso 1 — Criar cobertura mensal

1. Família seleciona a pessoa assistida.
2. Define segunda a sexta, 07:00–19:00, por um mês.
3. Sistema mostra prévia com datas, horas, custo e alertas.
4. Família confirma.
5. Central apresenta todas as ocorrências ainda vagas.
6. Família convida ou abre oportunidades para preencher as vagas.

### Caso 2 — Cobertura diurna e noturna

1. Família configura 07:00–19:00 e 19:00–07:00.
2. O calendário mostra dois turnos por dia.
3. O turno noturno atravessa a meia-noite sem duplicação financeira.
4. Qualquer período não preenchido aparece como lacuna.

### Caso 3 — Copiar uma semana

1. Família seleciona uma semana já planejada.
2. Escolhe copiar para as quatro semanas seguintes.
3. Prévia identifica conflitos, horas e custo.
4. Ao confirmar, novas vagas/convites são criados atomicamente.
5. Profissionais precisam aceitar as novas ocorrências quando aplicável.

### Caso 4 — Operar o plantão atual

1. Família abre o dia atual.
2. Seleciona o plantão em andamento.
3. Confere presença, notificações e prontuário permitido.
4. Abre pagamento ou detalhes sem perder o contexto do calendário.

### Caso 5 — Conciliar o mês

1. Família abre o resumo mensal.
2. Compara previsto, pendente, pago e estornado.
3. Abre os plantões que compõem um total.
4. O valor coincide com o painel financeiro para o mesmo paciente e período.

---

## 18. Critérios de pronto

- [x] Existe calendário por pessoa assistida com visões mensal, semanal, diária e agenda.
- [x] É possível navegar por qualquer mês e ano dentro dos limites da API.
- [x] Cobertura esperada e plantões reais são entidades distintas e conciliadas.
- [x] Recorrências cobrem todos os dias, dias úteis, finais de semana, dias selecionados e datas
      personalizadas.
- [ ] Prévia informa datas, horas, conflitos, alertas e custo antes de ações em lote.
- [x] Plantões exibem horário, profissional, categoria, status e origem do vínculo.
- [x] Lacunas aparecem somente em períodos previstos no plano de cobertura.
- [x] Resumos diário, semanal e mensal são calculados no backend a partir de plantões e pagamentos.
- [ ] Ações rápidas respeitam status, consentimento, conflito e política financeira.
- [ ] Todos os módulos operacionais previstos são alcançáveis a partir do plantão na central.
- [x] Família não acessa calendário de outra família; profissional não acessa a grade familiar.
- [ ] Grade e agenda funcionam por teclado, leitor de tela, tema claro/escuro e mobile.
- [ ] Testes unitários, integração real, smoke e Playwright cobrem os cenários críticos.
- [ ] Pessoa dona do produto valida o fluxo completo no navegador.

---

## 19. Testes obrigatórios

### Regras e integração

- expansão correta de todos os padrões de recorrência;
- plantão 19:00–07:00 atravessando dia e mês;
- detecção de lacunas parcial e total;
- plano sem plantão versus dia sem necessidade de cobertura;
- criação/cópia atômica diante de conflito;
- idempotência de ações em lote;
- consentimento profissional preservado ao copiar;
- totais em centavos sem erro de arredondamento;
- custo diário proporcional em plantão noturno;
- cancelamento, estorno e reagendamento refletidos imediatamente;
- RLS e IDOR para família, profissional e futura organização;
- consulta limitada por período e índices verificados.

### Componentes e E2E

- alternância mês/semana/dia/agenda;
- troca de paciente sem misturar eventos;
- filtros e destaque de lacunas;
- criação de escala com prévia;
- duplicação e cópia com confirmação;
- navegação para detalhes, presença, prontuário e pagamento;
- consistência com o painel financeiro;
- 375 px, 412 px e desktop nos temas claro e escuro;
- teclado, foco, nomes acessíveis e Axe sem violações sérias/críticas.

---

## 20. Entrega incremental

### Etapa A — Base operacional (implementada)

- contrato agregado do calendário;
- visão mensal e agenda mobile;
- seleção da pessoa assistida;
- plantões reais, status e detalhes;
- resumo financeiro do período.

### Etapa B — Planejamento de cobertura (implementada)

- planos e regras de cobertura;
- lacunas e indicadores;
- construtor de recorrência flexível;
- prévia e criação atômica.

### Etapa C — Ações rápidas e identificação

- duplicar/copiar/repetir;
- indicadores favorito, já atendeu, rede própria e plataforma;
- filtros e alertas operacionais.

### Etapa D — Consolidação

- visões semanal e diária completas;
- Realtime com reconciliação;
- acessibilidade, desempenho e homologação final;
- preparação para escopo de empresas sem ativá-lo no MVP.

---

## 21. Estado atual

A Etapa A está disponível localmente com rota própria por pessoa assistida, visões mensal, semanal,
diária e agenda, navegação por período, plantões reais, indicadores de profissional e resumo
financeiro agregado no backend. A Etapa B separa a necessidade de cobertura do contrato: a família
configura uma escala e o sistema gera espaços persistentes que podem permanecer vagos, receber um
profissional, ser cobertos por familiar ou ser desativados individualmente com motivo.

Estão disponíveis as modalidades 12x36 diurna/noturna com uma ou duas pessoas em revezamento,
cobertura 24 horas em dois blocos de 12 horas, 8 horas em dias úteis e escala customizada. Os
blocos possuem linguagem visual por turno, observação, ação direta de preenchimento e projeção
financeira sem cobrar ocorrências familiares ou desativadas.

Também estão implementados no código e no banco local: prévia de substituição 24 horas, confirmação
por conjunto exato de escalas, bloqueio diante de contratos ativos, combinação de duas alternâncias
12x36 complementares, limite de participantes por faixa, preferência de exibição de valores,
seleção múltipla com soma e indicador explícito de cobertura pendente.

Ainda faltam para a conclusão integral:

- duplicação, cópia e repetição em lote com prévia transacional;
- edição de um/próximos/todos os horários com análise prévia de contratos afetados;
- integração contextual de presença, prontuário, pagamento e notificações;
- Realtime, homologação completa de acessibilidade e cenários E2E do calendário.

O módulo permanece 🟡 até que as Etapas C e D sejam implementadas e validadas.

---

Versão: 1.1 | Última atualização: 2026-08-04
