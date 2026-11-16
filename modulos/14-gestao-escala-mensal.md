# Módulo 14 — Gestão de Escala Mensal por Casa

> Status: 🟡 Implementado para homologação local
> Última atualização: 2026-10-21

## Objetivo

Permitir que um gestor de escala ou administrador monte a competência mensal de cada pessoa
assistida sem criar um segundo ciclo contratual. A casa define a necessidade; `espacos_escala`
representa cada horário; `plantoes` continua representando convite, aceite, execução e pagamento.

## Escopo da primeira etapa

- acesso por paciente vinculado;
- configuração por casa: 24h, somente dia, somente noite ou dias específicos;
- horários, dias da semana, valor e pagador padrão;
- geração idempotente da competência mensal;
- grade mensal com turnos diurnos, noturnos e extras;
- seleção múltipla de espaços vagos;
- atribuição de profissional e condições operacionais;
- criação de convite no fluxo oficial de plantões;
- publicação do mês e motivo obrigatório nas mudanças posteriores;
- limite semanal, alerta por pagador, conflito de agenda e trilha de auditoria.
- edição de um único espaço, sem alterar a recorrência da casa;
- cancelamento individual com reabertura do espaço e notificação do profissional;
- consulta do histórico pelo próprio bloco, com ator, data, motivo e campos alterados;
- vínculo administrativo de gestor/supervisor a uma casa específica.

## Modelo e autorização

O papel público não muda. Supervisora de enfermagem é um cargo dentro de `gestor_escala`. O acesso
é permitido somente por convite e vínculo ativo. `vinculos_gestor_paciente` restringe as casas que
podem ser visualizadas e alteradas; as RPCs repetem essa validação no banco.

No convite administrativo, a função pode ser escolhida como “Enfermeira supervisora” ou “Gestor de
escala”. O administrador pode liberar uma família inteira ou uma casa específica; a família também
pode estabelecer o vínculo amplo já existente.

Os valores apresentados são estritamente operacionais. O módulo não expõe cobrança Asaas, split,
wallet, repasse, dados bancários nem documentos fiscais.

## Regras transacionais

1. Uma competência é única por pessoa assistida e primeiro dia do mês.
2. Gerar novamente o mesmo mês retorna a competência existente e não duplica espaços.
3. Um espaço pode reunir mais de um profissional, mas o mesmo profissional não pode ser duplicado
   nele nem ter horários sobrepostos.
4. Convites pendentes não contam como confirmação.
5. Quatro plantões confirmados na semana bloqueiam nova atribuição.
6. A projeção acima de dois confirmados para o mesmo pagador exige ciência explícita.
7. Horários sobrepostos do mesmo profissional são recusados.
8. Após a publicação, plantão extra ou atribuição exige motivo.
9. Toda atribuição em lote é atômica.
10. O pagador só pode ser a empresa ativa ou a família responsável pela pessoa assistida; a regra é
    validada no banco, não apenas na interface.
11. Plantões em andamento ou finalizados não podem ter o horário alterado nem ser cancelados pela
    grade de planejamento.
12. Registros de auditoria não podem ser atualizados nem excluídos pelos papéis da aplicação.

## Fora desta etapa

- importação automática de respostas do WhatsApp;
- envio de PDF ou mensagem diretamente pelo provedor;
- fechamento fiscal e financeiro;
- substituição automática de profissionais;
- confirmação automática de convite.

Esses itens permanecem planejados para as etapas seguintes e devem reaproveitar a competência e
as condições operacionais já persistidas.

## Teste de homologação

1. Entrar como gestor de escala ou administrador e abrir `/gestao-escalas`.
2. Selecionar “Gestão mensal”, escolher a casa e configurar a cobertura.
3. Gerar o mês e conferir a quantidade de blocos por dia.
4. Selecionar espaços vagos, informar profissional e condições e enviar os convites.
5. Confirmar que os blocos deixam de aparecer como abertos, mas continuam não confirmados.
6. Publicar o mês e tentar criar extra sem motivo; a operação deve ser recusada.
7. Repetir com motivo e conferir o ícone de histórico.
8. Abrir o lápis de um bloco, editar horário/valor/observação e conferir o histórico.
9. Cancelar um convite com justificativa e confirmar que o espaço volta a aparecer como vago.
10. Tentar usar o pagador de outra família; o banco deve recusar a operação.
