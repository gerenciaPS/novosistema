import type { PlantaoSemanaGestao, SemanaGestaoEscala } from '@quero-cuidar/shared';

type VisaoGestao = 'profissional' | 'pagador';

export interface MensagemEscalaProfissional {
  profissionalId: string;
  profissionalNome: string;
  texto: string;
}

const diaSemana = new Intl.DateTimeFormat('pt-BR', {
  weekday: 'long',
  timeZone: 'America/Sao_Paulo',
});
const diaMes = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  timeZone: 'America/Sao_Paulo',
});
const hora = new Intl.DateTimeFormat('pt-BR', {
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
  timeZone: 'America/Sao_Paulo',
});

export function filtrarPlantoesExportacao(
  semana: SemanaGestaoEscala,
  visao: VisaoGestao,
  selectedRowIds: string[],
) {
  if (selectedRowIds.length === 0) return semana.plantoes;
  const selecionados = new Set(selectedRowIds);
  return semana.plantoes.filter((plantao) =>
    selecionados.has(visao === 'profissional' ? plantao.profissionalId : plantao.pagadorId),
  );
}

function juntarItens(itens: string[]) {
  if (itens.length <= 1) return itens[0] ?? '';
  return `${itens.slice(0, -1).join(', ')} e ${itens.at(-1)}`;
}

function trechoPlantao(plantao: PlantaoSemanaGestao) {
  const inicio = new Date(plantao.inicio);
  const fim = new Date(plantao.fim);
  const pendencia = plantao.convitePendente ? ' (convite ainda não confirmado)' : '';
  return `${diaSemana.format(inicio)} (${diaMes.format(inicio)}) das ${hora.format(inicio)} às ${hora.format(fim)}${pendencia}`;
}

export function gerarMensagensEscala(
  semana: SemanaGestaoEscala,
  visao: VisaoGestao,
  selectedRowIds: string[],
): MensagemEscalaProfissional[] {
  const plantoes = filtrarPlantoesExportacao(semana, visao, selectedRowIds);
  return semana.profissionais
    .map((profissional) => {
      const turnos = plantoes
        .filter((plantao) => plantao.profissionalId === profissional.id)
        .sort((a, b) => a.inicio.localeCompare(b.inicio));
      if (turnos.length === 0) return null;
      return {
        profissionalId: profissional.id,
        profissionalNome: profissional.nome,
        texto: `Passando para confirmar os plantões que você se prontificou a fazer nos dias ${juntarItens(turnos.map(trechoPlantao))}.`,
      };
    })
    .filter((item): item is MensagemEscalaProfissional => Boolean(item));
}

export function nomeArquivoTexto(profissionalNome: string, inicio: string) {
  const nomeSeguro = profissionalNome
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('pt-BR')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `confirmacao-plantoes-${nomeSeguro}-${inicio}.txt`;
}

export function baixarTexto(mensagem: MensagemEscalaProfissional, inicio: string) {
  const url = URL.createObjectURL(new Blob([mensagem.texto], { type: 'text/plain;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = nomeArquivoTexto(mensagem.profissionalNome, inicio);
  link.click();
  URL.revokeObjectURL(url);
}

export async function copiarTexto(texto: string) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(texto);
    return;
  }
  const campo = document.createElement('textarea');
  campo.value = texto;
  campo.style.position = 'fixed';
  campo.style.opacity = '0';
  document.body.append(campo);
  campo.select();
  document.execCommand('copy');
  campo.remove();
}

function nomePagador(semana: SemanaGestaoEscala, id: string) {
  const pagador = semana.pagadores.find((item) => item.id === id);
  return pagador?.tipo === 'empresa' ? 'Empresa' : (pagador?.nome ?? 'Pagador');
}

function nomeProfissional(semana: SemanaGestaoEscala, id: string) {
  return semana.profissionais.find((item) => item.id === id)?.nome ?? 'Profissional';
}

function linhasPdf(semana: SemanaGestaoEscala, visao: VisaoGestao, selectedRowIds: string[]) {
  const plantoes = filtrarPlantoesExportacao(semana, visao, selectedRowIds);
  const fonte = visao === 'profissional' ? semana.profissionais : semana.pagadores;
  const selecionados = new Set(selectedRowIds);
  return fonte
    .filter((item) => selecionados.size === 0 || selecionados.has(item.id))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
    .map((item) => ({
      nome: item.nome,
      celulas: Array.from({ length: 7 }, (_, indice) => {
        const data = new Date(`${semana.inicio}T12:00:00-03:00`);
        data.setDate(data.getDate() + indice);
        const dataLocal = data.toISOString().slice(0, 10);
        return plantoes
          .filter(
            (plantao) =>
              plantao.dataLocal === dataLocal &&
              (visao === 'profissional'
                ? plantao.profissionalId === item.id
                : plantao.pagadorId === item.id),
          )
          .map((plantao) => {
            const outro =
              visao === 'profissional'
                ? nomePagador(semana, plantao.pagadorId)
                : nomeProfissional(semana, plantao.profissionalId);
            const estado = plantao.convitePendente
              ? ' [PENDENTE]'
              : plantao.excedeLimiteSemanal
                ? ' [LIMITE]'
                : '';
            return `${plantao.turno === 'diurno' ? 'D' : 'N'} · ${outro}${estado}`;
          })
          .join('\n');
      }),
    }));
}

export async function exportarEscalaPdf(
  semana: SemanaGestaoEscala,
  visao: VisaoGestao,
  selectedRowIds: string[],
) {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const margem = 8;
  const larguraNome = 44;
  const larguraDia = (297 - margem * 2 - larguraNome) / 7;
  const dias = Array.from({ length: 7 }, (_, indice) => {
    const data = new Date(`${semana.inicio}T12:00:00-03:00`);
    data.setDate(data.getDate() + indice);
    return `${diaSemana.format(data).slice(0, 3)}\n${diaMes.format(data)}`;
  });
  const linhas = linhasPdf(semana, visao, selectedRowIds);
  let y = 18;

  function cabecalho() {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(31, 75, 71);
    doc.text('Presença Saúde — Escala Home Care', margem, 9);
    doc.setFontSize(8);
    doc.setTextColor(32, 48, 46);
    const titulos = [visao === 'profissional' ? 'Cuidador' : 'Cliente', ...dias];
    let x = margem;
    titulos.forEach((titulo, indice) => {
      const largura = indice === 0 ? larguraNome : larguraDia;
      doc.setFillColor(227, 238, 236);
      doc.rect(x, y, largura, 11, 'FD');
      doc.text(titulo.split('\n'), x + 2, y + 4);
      x += largura;
    });
    y += 11;
  }

  cabecalho();
  doc.setFont('helvetica', 'normal');
  for (const linha of linhas) {
    const celulas = [linha.nome, ...linha.celulas];
    const quebradas = celulas.map((texto, indice) =>
      doc.splitTextToSize(texto || ' ', (indice === 0 ? larguraNome : larguraDia) - 4),
    );
    const altura = Math.max(12, Math.max(...quebradas.map((item) => item.length)) * 4 + 4);
    if (y + altura > 200) {
      doc.addPage();
      y = 18;
      cabecalho();
    }
    let x = margem;
    quebradas.forEach((texto, indice) => {
      const largura = indice === 0 ? larguraNome : larguraDia;
      doc.rect(x, y, largura, altura);
      doc.text(texto, x + 2, y + 4);
      x += largura;
    });
    y += altura;
  }
  doc.save(`escala-home-care-${semana.inicio}.pdf`);
}
