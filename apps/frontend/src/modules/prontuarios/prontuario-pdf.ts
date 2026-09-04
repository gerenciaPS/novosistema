import type {
  ProntuarioCompleto,
  SinaisVitais,
  TipoProntuarioCompleto,
} from '@quero-cuidar/shared';
import { nomeArquivoProntuarioPdf } from './prontuario-pdf-filename';
import { montarSecaoTemplateProntuarioPdf } from './prontuario-template-pdf';

export { nomeArquivoProntuarioPdf };

export interface CampoPdf {
  rotulo: string;
  valor: string;
}

export interface SecaoProntuarioPdf {
  titulo: string;
  campos: CampoPdf[];
}

const tipoProntuarioLabel: Record<TipoProntuarioCompleto, string> = {
  tipo1: 'Tipo 1 - Companhia',
  tipo2: 'Tipo 2 - Atividades de vida diária',
  tipo3: 'Tipo 3 - Cuidado intensivo',
};

const statusLabel = {
  rascunho: 'Rascunho',
  finalizado: 'Finalizado e bloqueado para edição',
} as const;

function texto(value: string | null | undefined) {
  const normalized = value?.trim();
  return normalized || 'Não informado';
}

function lista(value: string[]) {
  return value.length > 0 ? value.join(', ') : 'Não informado';
}

function booleano(value: boolean) {
  return value ? 'Sim' : 'Não';
}

function dataHora(value: string | null) {
  if (!value) return 'Não informado';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Não informado';
  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(date);
}

function camposSinaisVitais(sinais: SinaisVitais): CampoPdf[] {
  const valor = (value: number | null, unit = '') =>
    value === null ? 'Não informado' : `${value}${unit}`;
  return [
    {
      rotulo: 'Pressão arterial',
      valor:
        sinais.paSistolica === null || sinais.paDiastolica === null
          ? 'Não informado'
          : `${sinais.paSistolica}/${sinais.paDiastolica} mmHg`,
    },
    { rotulo: 'Frequência cardíaca', valor: valor(sinais.fc, ' bpm') },
    { rotulo: 'Frequência respiratória', valor: valor(sinais.fr, ' irpm') },
    { rotulo: 'Temperatura', valor: valor(sinais.temperatura, ' °C') },
    { rotulo: 'Saturação de O2', valor: valor(sinais.saturacaoO2, '%') },
    { rotulo: 'Glicemia', valor: valor(sinais.glicemia, ' mg/dL') },
  ];
}

function secoesEspecificas(prontuario: ProntuarioCompleto): SecaoProntuarioPdf[] {
  if (prontuario.tipo === 'tipo1') {
    return [
      {
        titulo: 'Companhia e segurança',
        campos: [
          { rotulo: 'Estado geral', valor: texto(prontuario.dados.estadoGeral) },
          { rotulo: 'Nível de consciência', valor: texto(prontuario.dados.nivelConsciencia) },
          { rotulo: 'Humor', valor: texto(prontuario.dados.humor) },
          { rotulo: 'Segurança do ambiente', valor: lista(prontuario.dados.segurancaAmbiente) },
          { rotulo: 'Risco de queda', valor: texto(prontuario.dados.riscoQueda) },
          { rotulo: 'Atividades de vida diária', valor: lista(prontuario.dados.avds) },
          {
            rotulo: 'Atividades realizadas',
            valor: texto(prontuario.dados.atividadesRealizadas),
          },
          {
            rotulo: 'Confirmação técnica',
            valor: booleano(prontuario.dados.confirmacaoTecnica),
          },
        ],
      },
    ];
  }

  if (prontuario.tipo === 'tipo2') {
    const medicacoes: CampoPdf[] =
      prontuario.dados.medicacoes.length === 0
        ? [{ rotulo: 'Medicações', valor: 'Nenhuma medicação registrada' }]
        : prontuario.dados.medicacoes.map((medicacao, index) => ({
            rotulo: `Medicação ${index + 1}`,
            valor: `${medicacao.medicamento} - ${medicacao.dose} - ${medicacao.horario} - via ${medicacao.via}`,
          }));
    return [
      {
        titulo: 'Atividades de vida diária',
        campos: [
          { rotulo: 'Estado geral inicial', valor: texto(prontuario.dados.estadoGeralInicial) },
          { rotulo: 'Mobilidade', valor: texto(prontuario.dados.mobilidade) },
          { rotulo: 'Higiene', valor: lista(prontuario.dados.higiene) },
          { rotulo: 'Conforto', valor: lista(prontuario.dados.conforto) },
          {
            rotulo: 'Alimentação e hidratação',
            valor: lista(prontuario.dados.alimentacaoHidratacao),
          },
          { rotulo: 'Eliminações', valor: lista(prontuario.dados.eliminacoes) },
          { rotulo: 'Integridade da pele', valor: texto(prontuario.dados.integridadePele) },
          { rotulo: 'Sono', valor: texto(prontuario.dados.sono) },
          {
            rotulo: 'Orientações para o próximo plantão',
            valor: texto(prontuario.dados.orientacoesProximoPlantao),
          },
        ],
      },
      { titulo: 'Medicações administradas', campos: medicacoes },
      { titulo: 'Sinais vitais', campos: camposSinaisVitais(prontuario.dados.sinaisVitais) },
    ];
  }

  return [
    {
      titulo: 'Cuidado intensivo',
      campos: [
        { rotulo: 'Estado clínico', valor: texto(prontuario.dados.estadoClinico) },
        { rotulo: 'Suporte vital', valor: lista(prontuario.dados.suporteVital) },
        { rotulo: 'Dispositivos', valor: lista(prontuario.dados.dispositivos) },
        { rotulo: 'Procedimentos', valor: lista(prontuario.dados.procedimentos) },
        { rotulo: 'Nutrição', valor: texto(prontuario.dados.nutricao) },
        { rotulo: 'Eliminações', valor: lista(prontuario.dados.eliminacoes) },
        { rotulo: 'Integridade da pele', valor: texto(prontuario.dados.integridadePele) },
        {
          rotulo: 'Intercorrências críticas',
          valor: texto(prontuario.dados.intercorrenciasCriticas),
        },
        { rotulo: 'Conduta clínica', valor: texto(prontuario.dados.condutaClinica) },
        {
          rotulo: 'Comunicação com médico',
          valor: texto(prontuario.dados.comunicacaoMedico),
        },
      ],
    },
    { titulo: 'Sinais vitais', campos: camposSinaisVitais(prontuario.dados.sinaisVitais) },
  ];
}

export function montarSecoesProntuarioPdf(prontuario: ProntuarioCompleto): SecaoProntuarioPdf[] {
  const secoes: SecaoProntuarioPdf[] = [
    {
      titulo: 'Identificação',
      campos: [
        { rotulo: 'Cliente assistido', valor: texto(prontuario.pacienteNome) },
        { rotulo: 'Profissional responsável', valor: texto(prontuario.profissionalNome) },
        { rotulo: 'Tipo de prontuário', valor: tipoProntuarioLabel[prontuario.tipo] },
        { rotulo: 'Variação pediátrica', valor: booleano(prontuario.variacaoPediatrica) },
        { rotulo: 'Situação do registro', valor: statusLabel[prontuario.status] },
        { rotulo: 'Identificador do plantão', valor: prontuario.plantaoId },
      ],
    },
    {
      titulo: 'Registro e assinatura',
      campos: [
        { rotulo: 'Criado em', valor: dataHora(prontuario.criadoEm) },
        { rotulo: 'Última atualização', valor: dataHora(prontuario.atualizadoEm) },
        { rotulo: 'Assinado em', valor: dataHora(prontuario.assinadoEm) },
        { rotulo: 'Finalizado em', valor: dataHora(prontuario.finalizadoEm) },
      ],
    },
    {
      titulo: 'Resumo do cuidado',
      campos: [
        { rotulo: 'Descrição do cuidado realizado', valor: texto(prontuario.descricaoCuidado) },
        { rotulo: 'Intercorrências', valor: texto(prontuario.intercorrencias) },
        { rotulo: 'Tarefas combinadas executadas', valor: booleano(prontuario.tarefasExecutadas) },
      ],
    },
    ...secoesEspecificas(prontuario),
  ];

  const secaoTemplate = montarSecaoTemplateProntuarioPdf(prontuario);
  if (secaoTemplate) secoes.push(secaoTemplate);

  if (prontuario.variacaoPediatrica && prontuario.pediatrico) {
    const alertas = Object.entries(prontuario.pediatrico.alertasPediatricos)
      .filter(([, ativo]) => ativo)
      .map(
        ([alerta]) =>
          ({
            febre: 'Febre',
            desidratacao: 'Desidratação',
            sinaisGravidade: 'Sinais de gravidade',
          })[alerta],
      )
      .filter(Boolean)
      .join(', ');
    secoes.push({
      titulo: 'Variação pediátrica',
      campos: [
        {
          rotulo: 'Orientações ao responsável',
          valor: texto(prontuario.pediatrico.orientacoesResponsavel),
        },
        { rotulo: 'Alertas pediátricos', valor: alertas || 'Nenhum alerta registrado' },
        {
          rotulo: 'Materiais educativos fornecidos',
          valor: lista(prontuario.pediatrico.materiaisEducativos),
        },
      ],
    });
  }

  return secoes;
}

export async function gerarProntuarioPdf(prontuario: ProntuarioCompleto): Promise<ArrayBuffer> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  const largura = doc.internal.pageSize.getWidth();
  const altura = doc.internal.pageSize.getHeight();
  const margem = 18;
  const larguraUtil = largura - margem * 2;
  const limiteInferior = altura - 20;
  const azul = [17, 94, 89] as const;
  const cinza = [78, 88, 94] as const;
  let y = 0;

  doc.setProperties({
    title: `Prontuário - ${prontuario.pacienteNome ?? 'Cliente assistido'}`,
    subject: 'Registro clínico de plantão',
    author: 'Quero Cuidar',
    creator: 'Quero Cuidar',
  });

  const cabecalho = (primeiraPagina: boolean) => {
    doc.setFillColor(...azul);
    doc.rect(0, 0, largura, primeiraPagina ? 7 : 4, 'F');
    doc.setTextColor(...azul);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(primeiraPagina ? 10 : 9);
    doc.text('QUERO CUIDAR', margem, primeiraPagina ? 18 : 12);
    if (primeiraPagina) {
      doc.setTextColor(28, 35, 39);
      doc.setFontSize(20);
      doc.text('Prontuário do plantão', margem, 29);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(...cinza);
      doc.text(`Gerado em ${dataHora(new Date().toISOString())}`, margem, 36);
      y = 45;
    } else {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(...cinza);
      doc.text(texto(prontuario.pacienteNome), largura - margem, 12, { align: 'right' });
      y = 20;
    }
  };

  const novaPagina = () => {
    doc.addPage();
    cabecalho(false);
  };

  const garantirEspaco = (necessario: number) => {
    if (y + necessario > limiteInferior) novaPagina();
  };

  cabecalho(true);
  for (const secao of montarSecoesProntuarioPdf(prontuario)) {
    garantirEspaco(13);
    doc.setFillColor(232, 244, 242);
    doc.roundedRect(margem, y, larguraUtil, 8, 1.5, 1.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...azul);
    doc.text(secao.titulo, margem + 3, y + 5.4);
    y += 12;

    for (const campo of secao.campos) {
      garantirEspaco(10);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(...cinza);
      doc.text(campo.rotulo, margem, y);
      y += 4.5;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(28, 35, 39);
      const linhas = doc.splitTextToSize(campo.valor, larguraUtil) as string[];
      for (const linha of linhas) {
        garantirEspaco(5);
        doc.text(linha, margem, y);
        y += 4.5;
      }
      y += 2.5;
    }
    y += 2;
  }

  const paginas = doc.getNumberOfPages();
  for (let pagina = 1; pagina <= paginas; pagina += 1) {
    doc.setPage(pagina);
    doc.setDrawColor(205, 211, 214);
    doc.line(margem, altura - 15, largura - margem, altura - 15);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...cinza);
    doc.text(
      'Documento confidencial. Compartilhe apenas com pessoas autorizadas.',
      margem,
      altura - 10,
    );
    doc.text(`Página ${pagina} de ${paginas}`, largura - margem, altura - 10, { align: 'right' });
  }

  return doc.output('arraybuffer');
}

export async function baixarProntuarioPdf(prontuario: ProntuarioCompleto) {
  const bytes = await gerarProntuarioPdf(prontuario);
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = nomeArquivoProntuarioPdf(prontuario);
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
