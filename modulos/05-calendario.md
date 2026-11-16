# Módulo 05 — Calendário/Escala e Gestor de Escala

> Status: 🟡 Gestão semanal pronta; gestão mensal em homologação local
> Última atualização: 2026-11-16

## 1. Escopo

Este documento registra a camada de gestão sobre o calendário da família. A especificação ampla do
calendário assistencial continua em
[`13-central-gestao-assistencia.md`](./13-central-gestao-assistencia.md), e o ciclo contratual do
plantão continua em [`05-plantoes.md`](./05-plantoes.md).

O Gestor de Escala não cria uma segunda entidade contratual. Ele enxerga necessidades geradas em
`espacos_escala` e, ao preencher uma delas, cria um convite no fluxo normal de `plantoes`.

Para cada pessoa assistida, somente uma configuração de escala pode estar ativa em um mesmo
período. A validação existe na prévia do backend e em trigger transacional no banco. Encerrar uma
escala remove espaços futuros ainda não contratados, preserva o histórico e não substitui o fluxo
contratual quando já existe profissional confirmado.

## 2. Acesso e privacidade

- Papel: `gestor_escala`.
- Criação: somente administrador/convite; não existe opção no cadastro público.
- Vínculo com família: administrador ou a própria família.
- Compartilhamento opcional: contato/endereço e preferências/rotina, ambos desligados por padrão.
- Profissionais operáveis: cuidador, técnico de enfermagem e enfermeiro.
- Dados proibidos: cobranças, pagamentos, split, repasses, dados bancários e documentos fiscais do
  pagador. O valor combinado e as condições operacionais do plantão são visíveis apenas na gestão
  mensal, pois são necessários para montar a escala.
- Toda autorização e revogação de compartilhamento possui data, hora e responsável.

## 3. Semana operacional

A rota `/gestao-escalas` oferece visão de segunda a domingo:

- por profissional, com uma linha para cada profissional e contador `X/2` por pagador;
- por cliente/pagador, com uma linha por pagador e contador `X/2` por profissional;
- convite pendente em amarelo e identificado como “Convite não confirmado”;
- terceiro plantão confirmado do mesmo par em vermelho, com confirmação explícita de risco;
- ação “Lançar convite” somente quando existe espaço vago naquela célula.

O limite considera `agendado`, `em_andamento` e `finalizado`. Convites, interesses e negociações
continuam visíveis como pendentes, mas não contam. O fuso de agrupamento é `America/Sao_Paulo`.

## 4. Pagadores

O pagador pode ser uma família vinculada ao CPF ou a empresa Presença Saúde vinculada ao CNPJ.
Enquanto os dados oficiais da empresa não forem cadastrados pelo administrador, o pagador empresa
permanece `pendente` e não pode ser associado a novos plantões.

## 5. Fechamento e disponibilidade

- Mensagem de abertura usa o texto jurídico fixo e não cita datas específicas.
- Mensagem de reposição lista apenas espaços vagos sem plantão lançado.
- Folgas, familiares, desativações e convites pendentes não aparecem como lacuna na reposição.
- “Não necessário” desativa somente o espaço escolhido, registra o motivo padronizado e pode ser
  revertido. Um espaço com plantão ativo não pode ser dispensado.
- O texto de resposta do WhatsApp é opcional. O frontend detecta `dd/mm` e `dia dd`, pré-marca os
  espaços e exige revisão antes de salvar.
- As escolhas salvas geram convites pendentes em uma única transação. Falha em qualquer espaço
  desfaz todo o lote.

## 6. Auditoria

O trigger `plantoes_auditar_gestao` registra automaticamente criação, edição e exclusão em
`escala_auditoria`, inclusive quando a alteração ocorre por outro módulo. A tela filtra por período,
profissional, pagador e responsável. O gestor recebe somente registros das famílias vinculadas e
nunca recebe os valores guardados no estado bruto do log.

## 7. Endpoints

| Método   | Rota                                                           | Uso                                  |
| -------- | -------------------------------------------------------------- | ------------------------------------ |
| POST     | `/api/v1/gestao-escalas/gestores/convidar`                     | Convite administrativo               |
| GET/POST | `/api/v1/gestao-escalas/vinculos`                              | Consulta/criação de vínculo          |
| PATCH    | `/api/v1/gestao-escalas/vinculos/:id/compartilhamento`         | Consentimento da família             |
| GET      | `/api/v1/gestao-escalas/semana`                                | Grade e contadores semanais          |
| POST     | `/api/v1/gestao-escalas/convites`                              | Preenche espaço com convite pendente |
| POST     | `/api/v1/gestao-escalas/riscos/confirmar`                      | Aceite do limite confirmado          |
| GET      | `/api/v1/gestao-escalas/fechamento`                            | Espaços do fechamento mensal         |
| PATCH    | `/api/v1/gestao-escalas/fechamento/:id/necessidade`            | Não necessário/reativar              |
| POST     | `/api/v1/gestao-escalas/disponibilidades`                      | Resposta e convites em lote          |
| GET      | `/api/v1/gestao-escalas/auditoria`                             | Histórico filtrável                  |
| GET      | `/api/v1/gestao-escalas/mensal/casas`                          | Casas autorizadas e configuração     |
| PUT      | `/api/v1/gestao-escalas/mensal/casas/:pacienteId/configuracao` | Configuração da casa                 |
| POST     | `/api/v1/gestao-escalas/mensal/casas/:pacienteId/competencias` | Geração do mês                       |
| GET      | `/api/v1/gestao-escalas/mensal/casas/:pacienteId/espacos`      | Grade mensal                         |
| POST     | `/api/v1/gestao-escalas/mensal/competencias/:id/publicar`      | Publicação do mês                    |
| POST     | `/api/v1/gestao-escalas/mensal/competencias/:id/extras`        | Plantão extra                        |
| POST     | `/api/v1/gestao-escalas/mensal/atribuicoes`                    | Convites em lote com condições       |

## 8. Gestão mensal por casa

- A aba “Gestão mensal” seleciona pessoa assistida e competência.
- A configuração da casa define cobertura 24h, somente dia, somente noite ou dias específicos.
- Gerar mês cria necessidades reais em `espacos_escala`; não cria profissionais fictícios.
- Espaços abertos aceitam seleção múltipla e uma única aplicação de profissional, valor, pagador,
  nota, transporte e observação.
- A aplicação cria convites `convite_enviado` no fluxo contratual existente. O profissional ainda
  precisa aceitar.
- Publicação congela o marco operacional: alterações posteriores exigem motivo.
- A interface apresenta turno diurno, noturno e extra com sinais além da cor.

## 9. Homologação mínima

1. Entrar como Gestor e confirmar que Financeiro não aparece no menu.
2. Alternar entre as duas visões semanais.
3. Criar convite por célula e confirmar que surge como não confirmado.
4. Confirmar que uma segunda criação no mesmo espaço é recusada pelo banco.
5. Gerar abertura e reposição, marcar e reativar “não necessário”.
6. Colar resposta com datas, revisar checkboxes e criar convites.
7. Verificar criação na auditoria e aplicar filtros.
8. Confirmar que o terceiro plantão aceito do mesmo par exige registro de risco.
9. Configurar uma casa 24h, gerar um mês e confirmar dois espaços por dia.
10. Selecionar vários espaços, aplicar profissional e conferir os convites pendentes.
11. Publicar a competência e confirmar que plantão extra/alteração exige motivo.
