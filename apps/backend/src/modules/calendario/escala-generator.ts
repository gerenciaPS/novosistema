import type { CriarEscalaAssistenciaBody, TipoTurnoEscala } from '@quero-cuidar/shared';

export interface OcorrenciaEscalaGerada {
  numero: number;
  inicio: string;
  fim: string;
  tipo_turno: Exclude<TipoTurnoEscala, 'avulso'>;
  status: 'vago' | 'folga_escala';
  valor_estimado: number;
}

const DIA_MS = 86_400_000;

function parseData(data: string) {
  return new Date(`${data}T12:00:00-03:00`);
}

function formatarData(data: Date) {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(data);
}

function adicionarDias(data: Date, quantidade: number) {
  return new Date(data.getTime() + quantidade * DIA_MS);
}

function criarOcorrencia(
  data: string,
  inicio: string,
  fim: string,
  tipoTurno: OcorrenciaEscalaGerada['tipo_turno'],
  valorEstimado: number,
  status: OcorrenciaEscalaGerada['status'] = 'vago',
): Omit<OcorrenciaEscalaGerada, 'numero'> {
  const inicioDate = new Date(`${data}T${inicio}:00-03:00`);
  let fimDate = new Date(`${data}T${fim}:00-03:00`);
  if (fimDate <= inicioDate) fimDate = adicionarDias(fimDate, 1);
  return {
    inicio: inicioDate.toISOString(),
    fim: fimDate.toISOString(),
    tipo_turno: tipoTurno,
    status,
    valor_estimado: valorEstimado,
  };
}

function nomePadrao(input: CriarEscalaAssistenciaBody) {
  const nomes: Record<CriarEscalaAssistenciaBody['tipo'], string> = {
    doze_trinta_seis_diurna_um: '12x36 diurna · 1 profissional',
    doze_trinta_seis_diurna_dois: 'Cobertura diurna diária · 2 profissionais',
    doze_trinta_seis_noturna_um: '12x36 noturna · 1 profissional',
    doze_trinta_seis_noturna_dois: 'Cobertura noturna diária · 2 profissionais',
    vinte_quatro_horas: 'Cobertura 24 horas · diurna e noturna',
    oito_horas_dias_uteis: '8 horas · segunda a sexta',
    customizada: 'Escala customizada',
  };
  return nomes[input.tipo];
}

// Cada modalidade possui uma regra explícita de expansão diária.
// eslint-disable-next-line complexity
export function gerarOcorrenciasEscala(input: CriarEscalaAssistenciaBody) {
  const inicio = parseData(input.dataInicio);
  const fim = input.dataFim ? parseData(input.dataFim) : adicionarDias(inicio, 89);
  const ocorrencias: Array<Omit<OcorrenciaEscalaGerada, 'numero'>> = [];

  for (let data = inicio, indiceDia = 0; data <= fim; data = adicionarDias(data, 1), indiceDia++) {
    const dataLocal = formatarData(data);
    const diaSemana = data.getDay();
    const semanaValida = Math.floor(indiceDia / 7) % input.intervaloSemanas === 0;
    const adicionarDiurno = () =>
      ocorrencias.push(
        criarOcorrencia(
          dataLocal,
          input.horarioDiurnoInicio,
          input.horarioDiurnoFim,
          'diurno_12h',
          input.valorEstimado,
        ),
      );
    const adicionarNoturno = () =>
      ocorrencias.push(
        criarOcorrencia(
          dataLocal,
          input.horarioNoturnoInicio,
          input.horarioNoturnoFim,
          'noturno_12h',
          input.valorEstimado,
        ),
      );
    const adicionarFolgaDiurna = () =>
      ocorrencias.push(
        criarOcorrencia(
          dataLocal,
          input.horarioDiurnoInicio,
          input.horarioDiurnoFim,
          'diurno_12h',
          0,
          'folga_escala',
        ),
      );
    const adicionarFolgaNoturna = () =>
      ocorrencias.push(
        criarOcorrencia(
          dataLocal,
          input.horarioNoturnoInicio,
          input.horarioNoturnoFim,
          'noturno_12h',
          0,
          'folga_escala',
        ),
      );

    switch (input.tipo) {
      case 'doze_trinta_seis_diurna_um':
        if (indiceDia % 2 === 0) adicionarDiurno();
        else adicionarFolgaDiurna();
        break;
      case 'doze_trinta_seis_diurna_dois':
        adicionarDiurno();
        break;
      case 'doze_trinta_seis_noturna_um':
        if (indiceDia % 2 === 0) adicionarNoturno();
        else adicionarFolgaNoturna();
        break;
      case 'doze_trinta_seis_noturna_dois':
        adicionarNoturno();
        break;
      case 'vinte_quatro_horas':
        adicionarDiurno();
        adicionarNoturno();
        break;
      case 'oito_horas_dias_uteis':
        if (diaSemana >= 1 && diaSemana <= 5) {
          ocorrencias.push(
            criarOcorrencia(
              dataLocal,
              input.horarioInicio,
              input.horarioFim,
              'oito_horas',
              input.valorEstimado,
            ),
          );
        }
        break;
      case 'customizada':
        if (semanaValida && input.diasSemana.includes(diaSemana)) {
          ocorrencias.push(
            criarOcorrencia(
              dataLocal,
              input.horarioInicio,
              input.horarioFim,
              'customizado',
              input.valorEstimado,
            ),
          );
        }
        break;
    }
  }

  return {
    nome: input.nome || nomePadrao(input),
    dataFimGerada: formatarData(fim),
    ocorrencias: ocorrencias.map((item, index) => ({ ...item, numero: index + 1 })),
  };
}
