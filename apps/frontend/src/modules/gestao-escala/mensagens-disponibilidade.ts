import type { EspacoFechamentoMes } from '@quero-cuidar/shared';

export function nomeMesAno(mes: string) {
  const value = new Date(`${mes.slice(0, 7)}-01T12:00:00`);
  const text = value.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function gerarMensagemAbertura(mes: string) {
  return `Bom dia!

Estou iniciando o fechamento da escala de plantões do período de ${nomeMesAno(mes)}.

Quem tiver interesse e disponibilidade, por favor me informe quais dias e horários consegue atender. A escala será montada de acordo com a disponibilidade informada por cada profissional.

Lembro que a prestação dos serviços é realizada como profissional autônoma (MEI), mediante emissão de nota fiscal referente aos plantões efetivamente realizados.

Cada profissional é livre para aceitar ou recusar os plantões oferecidos, bem como prestar serviços para outros clientes e empresas, não havendo exclusividade.

Os plantões serão contratados individualmente, conforme a necessidade dos clientes, respeitando o limite máximo de dois plantões por semana para cada profissional.

Quem tiver disponibilidade, por favor me envie os dias e horários em que poderá atender para que eu possa organizar a escala deste mês.

Muito obrigada!`;
}

function formatTime(value: string) {
  return new Date(value).toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'America/Sao_Paulo',
  });
}

export function formatOpenSpace(space: EspacoFechamentoMes) {
  const date = new Date(`${space.dataLocal}T12:00:00`).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    weekday: 'short',
  });
  return `• ${date} — ${space.turno === 'diurno' ? 'Diurno' : 'Noturno'} (${formatTime(space.inicio)}–${formatTime(space.fim)}) — ${space.pacienteNome}`;
}

export function gerarMensagemReposicao(mes: string, spaces: EspacoFechamentoMes[]) {
  const open = spaces.filter((space) => space.situacao === 'aberto');
  const list = open.length > 0
    ? open.map(formatOpenSpace).join('\n')
    : 'Nenhum dia ou horário segue em aberto neste período.';
  return `Bom dia!

Continuamos organizando a escala de plantões de ${nomeMesAno(mes)}.

Atualmente, os seguintes dias e horários ainda seguem em aberto, precisando de cobertura:

${list}

Quem tiver interesse e disponibilidade para algum desses dias, por favor me informe. A escala será montada de acordo com a disponibilidade informada, respeitando sempre o limite máximo de dois plantões por semana para cada profissional.

Lembro que a prestação dos serviços é realizada como profissional autônoma (MEI), sem exclusividade, sendo livre para aceitar ou recusar os plantões oferecidos.

Muito obrigada!`;
}
