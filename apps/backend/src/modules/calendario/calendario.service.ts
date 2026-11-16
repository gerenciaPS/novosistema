/* eslint-disable max-lines */
import {
  CriarEscalaAssistenciaBodySchema,
  CalendarioAssistenciaSchema,
  ERROR_CODES,
  EscalaAssistenciaSchema,
  EspacoEscalaCalendarioSchema,
  PlantaoCalendarioSchema,
  PreviaEscalaAssistenciaSchema,
  PreferenciaValoresCalendarioSchema,
  ResumoCalendarioSchema,
  type AtualizarObservacaoEspacoBody,
  type AtualizarHorarioEspacoBody,
  type AtivarEscalaAssistenciaBody,
  type CalendarioQuery,
  type CriarEscalaAssistenciaBody,
  type DesativarEspacoBody,
  type EscalarFamiliarBody,
  type EspacoEscalaCalendario,
  type PlantaoCalendario,
  type PreferenciaValoresCalendario,
  type StatusEspacoEscala,
  type StatusFinanceiroCalendario,
  type StatusPlantao,
  type StatusVisualCalendario,
  type TipoEscalaAssistencia,
  type Usuario,
} from '@quero-cuidar/shared';

import { supabaseAuth } from '../../config/supabase';
import { AppError } from '../../shared/errors/app-error';
import type { CalendarioServiceContract } from './calendario.types';
import { gerarOcorrenciasEscala } from './escala-generator';

type AuthClient = ReturnType<typeof supabaseAuth>;

interface PacienteCalendarioRow {
  id: string;
  nome_completo: string;
}

interface PlantaoCalendarioRow {
  id: string;
  paciente_id: string;
  profissional_id: string | null;
  espaco_escala_id: string | null;
  tipo_solicitacao: PlantaoCalendario['tipoSolicitacao'];
  modo_escala: PlantaoCalendario['modoEscala'];
  status: StatusPlantao;
  inicio: string;
  fim: string;
  duracao_horas: number;
  valor_bruto: number;
}

interface EscalaRow {
  id: string;
  paciente_id: string;
  nome: string;
  tipo: TipoEscalaAssistencia;
  data_inicio: string;
  data_fim: string | null;
  configuracao: Record<string, unknown>;
  status: 'ativa' | 'encerrada';
}

interface EspacoRow {
  id: string;
  escala_id: string;
  paciente_id: string;
  inicio: string;
  fim: string;
  tipo_turno: Exclude<EspacoEscalaCalendario['tipoTurno'], 'avulso'>;
  status: 'vago' | 'familiar' | 'desativado' | 'folga_escala';
  valor_estimado: number;
  familiar_nome: string | null;
  familiar_vinculo: string | null;
  familiar_telefone: string | null;
  observacao: string;
  motivo_desativacao: string | null;
}

interface PagamentoCalendarioRow {
  plantao_id: string;
  status: string;
  valor_bruto: number;
}

interface CoberturaFamiliarRow {
  espaco_id: string;
  nome: string;
  vinculo: string;
  telefone: string;
}

interface ProfissionalCalendarioRow {
  usuario_id: string;
  tipo: 'cuidador' | 'tecnico' | 'enfermeiro' | 'assistente';
  nome_completo: string;
}

interface PlantaoImpactoRow {
  id: string;
  espaco_escala_id: string;
  profissional_id: string | null;
  status: StatusPlantao;
}

const STATUS_TERMINAIS_SEM_PROJECAO = new Set<StatusPlantao>([
  'cancelado',
  'recusado',
  'expirado',
  'sem_acordo',
]);
const STATUS_CONFIRMADOS = new Set<StatusPlantao>(['agendado', 'em_andamento', 'finalizado']);
const STATUS_VAGOS = new Set<StatusPlantao>([
  'vago',
  'convite_enviado',
  'interesse_manifestado',
  'em_negociacao',
]);

function dadosIndisponiveis() {
  return new AppError(
    ERROR_CODES.SERVICO_DADOS_INDISPONIVEL,
    'Nao foi possivel carregar o calendario da assistencia.',
    503,
  );
}

// eslint-disable-next-line complexity
function mapearErroAcao(message: string) {
  if (message.includes('escala_ativa_nao_excluivel')) {
    return new AppError(
      ERROR_CODES.PLANTAO_TRANSICAO_INVALIDA,
      'Encerre a escala antes de excluí-la.',
      409,
    );
  }
  if (message.includes('escala_periodo_sobreposto')) {
    return new AppError(
      ERROR_CODES.PLANTAO_TRANSICAO_INVALIDA,
      'Já existe uma escala ativa para esta pessoa no período informado. Encerre ou edite a escala vigente antes de criar outra.',
      409,
    );
  }
  if (message.includes('limite_profissionais_escala_atingido')) {
    return new AppError(
      ERROR_CODES.PLANTAO_TRANSICAO_INVALIDA,
      'Esta faixa 12x36 já atingiu o limite de profissionais do revezamento.',
      409,
    );
  }
  if (message.includes('cobertura_24h_ativa')) {
    return new AppError(
      ERROR_CODES.PLANTAO_TRANSICAO_INVALIDA,
      'Existe uma cobertura 24 horas ativa para esta pessoa no período informado.',
      409,
    );
  }
  if (message.includes('substituicao_24h_') || message.includes('confirmacao_substituicao_24h')) {
    return new AppError(
      ERROR_CODES.PLANTAO_TRANSICAO_INVALIDA,
      message.includes('contratos_ativos')
        ? 'Existem contratos ativos nas escalas afetadas. Cancele-os pelo fluxo contratual antes da substituição.'
        : 'A prévia da substituição 24 horas mudou. Revise e confirme novamente.',
      409,
    );
  }
  if (
    message.includes('escala_12x36_nao_combinavel') ||
    message.includes('alternancia_12x36_nao_complementar')
  ) {
    return new AppError(
      ERROR_CODES.PLANTAO_TRANSICAO_INVALIDA,
      'As duas escalas 12x36 não formam uma alternância complementar compatível.',
      409,
    );
  }
  if (
    message.includes('espaco_horario_ja_ocupado') ||
    message.includes('espacos_escala_sem_sobreposicao')
  ) {
    return new AppError(
      ERROR_CODES.PLANTAO_TRANSICAO_INVALIDA,
      'Ja existe um plantao ou uma escala para esta pessoa nesse horario. Edite o espaco existente em vez de criar outro.',
      409,
    );
  }
  if (message.includes('escala_nao_encontrada')) {
    return new AppError(ERROR_CODES.NAO_ENCONTRADO, 'Escala nao encontrada.', 404);
  }
  if (message.includes('escala_com_profissionais')) {
    return new AppError(
      ERROR_CODES.PLANTAO_TRANSICAO_INVALIDA,
      'A escala possui profissionais associados. Cancele os plantoes pelo fluxo contratual antes de alterar a recorrencia.',
      409,
    );
  }
  if (message.includes('horario_com_profissional_confirmado')) {
    return new AppError(
      ERROR_CODES.PLANTAO_TRANSICAO_INVALIDA,
      'Há profissional confirmado neste plantão. Use o reagendamento contratual para alterar o horário.',
      409,
    );
  }
  if (message.includes('folga_nao_editavel')) {
    return new AppError(
      ERROR_CODES.PLANTAO_TRANSICAO_INVALIDA,
      'A folga pertence à recorrência 12x36 e só pode ser alterada pela configuração da escala.',
      409,
    );
  }
  if (message.includes('profissional_ja_escalado_no_espaco')) {
    return new AppError(
      ERROR_CODES.PLANTAO_TRANSICAO_INVALIDA,
      'Este profissional já está vinculado a este plantão.',
      409,
    );
  }
  if (message.includes('familiar_ja_escalado')) {
    return new AppError(
      ERROR_CODES.PLANTAO_TRANSICAO_INVALIDA,
      'Este familiar já está vinculado a este plantão.',
      409,
    );
  }
  if (message.includes('espaco_nao_encontrado')) {
    return new AppError(ERROR_CODES.NAO_ENCONTRADO, 'Espaco da escala nao encontrado.', 404);
  }
  if (message.includes('espaco_com_profissional')) {
    return new AppError(
      ERROR_CODES.PLANTAO_TRANSICAO_INVALIDA,
      'Existe um profissional escalado. Cancele o plantao pelo fluxo contratual antes de desativar.',
      409,
    );
  }
  if (
    message.includes('espaco_indisponivel') ||
    message.includes('motivo_desativacao_obrigatorio') ||
    message.includes('espaco_nao_')
  ) {
    return new AppError(
      ERROR_CODES.PLANTAO_TRANSICAO_INVALIDA,
      'Esta acao nao esta disponivel para o espaco selecionado.',
      409,
    );
  }
  return dadosIndisponiveis();
}

function arredondar(valor: number) {
  return Math.round((valor + Number.EPSILON) * 100) / 100;
}

function dataEmMilissegundos(data: string) {
  return new Date(`${data}T12:00:00-03:00`).getTime();
}

function dataSomada(data: string, quantidadeDias: number) {
  const valor = new Date(`${data}T12:00:00-03:00`);
  valor.setUTCDate(valor.getUTCDate() + quantidadeDias);
  return valor.toISOString().slice(0, 10);
}

function periodosSobrepostos(inicioA: string, fimA: string | null, inicioB: string, fimB: string) {
  const aFim = fimA ? dataEmMilissegundos(fimA) : Number.POSITIVE_INFINITY;
  return (
    dataEmMilissegundos(inicioA) <= dataEmMilissegundos(fimB) &&
    dataEmMilissegundos(inicioB) <= aFim
  );
}

function faixa12x36(tipo: TipoEscalaAssistencia) {
  if (tipo.startsWith('doze_trinta_seis_diurna')) return 'diurna';
  if (tipo.startsWith('doze_trinta_seis_noturna')) return 'noturna';
  return null;
}

function tipoDuplo12x36(tipo: TipoEscalaAssistencia): TipoEscalaAssistencia | null {
  if (tipo === 'doze_trinta_seis_diurna_um') return 'doze_trinta_seis_diurna_dois';
  if (tipo === 'doze_trinta_seis_noturna_um') return 'doze_trinta_seis_noturna_dois';
  return null;
}

function configuracaoSemComandos(input: CriarEscalaAssistenciaBody, dataFimGerada: string) {
  const configuracao: Record<string, unknown> = { ...input };
  delete configuracao.escalasSubstituir;
  delete configuracao.combinarComEscalaId;
  return { ...configuracao, dataFimGerada };
}

export function derivarStatusVisual(status: StatusPlantao): {
  statusVisual: StatusVisualCalendario;
  pendencia: string | null;
} {
  switch (status) {
    case 'vago':
      return { statusVisual: 'vago', pendencia: 'Selecionar ou buscar um profissional' };
    case 'convite_enviado':
      return { statusVisual: 'convite_enviado', pendencia: 'Aguardando resposta do profissional' };
    case 'interesse_manifestado':
      return { statusVisual: 'aguardando_resposta', pendencia: 'Familia precisa escolher' };
    case 'em_negociacao':
      return { statusVisual: 'aguardando_resposta', pendencia: 'Negociacao aguardando resposta' };
    case 'agendado':
      return { statusVisual: 'confirmado', pendencia: null };
    case 'em_andamento':
      return { statusVisual: 'em_andamento', pendencia: null };
    case 'finalizado':
      return { statusVisual: 'finalizado', pendencia: null };
    case 'cancelado':
    case 'recusado':
      return { statusVisual: 'cancelado', pendencia: null };
    case 'expirado':
      return { statusVisual: 'expirado', pendencia: null };
    case 'sem_acordo':
      return { statusVisual: 'sem_acordo', pendencia: null };
  }
}

export function derivarStatusFinanceiro(status?: string): StatusFinanceiroCalendario {
  if (!status) return 'nao_gerado';
  if (['RECEIVED', 'CONFIRMED'].includes(status)) return 'pago';
  if (['REFUNDED', 'CHARGEBACK'].includes(status)) return 'estornado';
  if (status === 'CANCELLED') return 'cancelado';
  return 'pendente';
}

export function agregarResumoCalendario(plantoes: PlantaoCalendario[]) {
  const vigentes = plantoes.filter((item) => !STATUS_TERMINAIS_SEM_PROJECAO.has(item.status));
  const confirmados = vigentes.filter((item) => STATUS_CONFIRMADOS.has(item.status));
  const porProfissional = new Map<
    string,
    {
      profissionalId: string;
      nome: string;
      quantidadePlantoes: number;
      totalHoras: number;
      valorPrevisto: number;
    }
  >();

  for (const plantao of vigentes) {
    if (!plantao.profissional) continue;
    const atual = porProfissional.get(plantao.profissional.id) ?? {
      profissionalId: plantao.profissional.id,
      nome: plantao.profissional.nome,
      quantidadePlantoes: 0,
      totalHoras: 0,
      valorPrevisto: 0,
    };
    atual.quantidadePlantoes += 1;
    atual.totalHoras = arredondar(atual.totalHoras + plantao.duracaoHoras);
    atual.valorPrevisto = arredondar(atual.valorPrevisto + plantao.valorBruto);
    porProfissional.set(atual.profissionalId, atual);
  }

  const somarValorFinanceiro = (status: StatusFinanceiroCalendario) =>
    arredondar(
      plantoes
        .filter((item) => item.financeiro.status === status)
        .reduce((total, item) => total + item.financeiro.valor, 0),
    );

  return ResumoCalendarioSchema.parse({
    quantidadeEspacos: vigentes.length,
    quantidadePlantoes: vigentes.length,
    quantidadeVagos: vigentes.filter((item) => STATUS_VAGOS.has(item.status)).length,
    quantidadeConfirmados: confirmados.length,
    quantidadeFamiliares: 0,
    quantidadeDesativados: 0,
    quantidadeFolgas: 0,
    totalHoras: arredondar(vigentes.reduce((total, item) => total + item.duracaoHoras, 0)),
    horasConfirmadas: arredondar(confirmados.reduce((total, item) => total + item.duracaoHoras, 0)),
    valorPrevisto: arredondar(vigentes.reduce((total, item) => total + item.valorBruto, 0)),
    valorPago: somarValorFinanceiro('pago'),
    valorPendente: somarValorFinanceiro('pendente'),
    valorEstornado: somarValorFinanceiro('estornado'),
    porProfissional: [...porProfissional.values()].sort((a, b) => a.nome.localeCompare(b.nome)),
  });
}

export function agregarResumoEspacos(
  espacos: EspacoEscalaCalendario[],
  plantoes?: PlantaoCalendario[],
) {
  const ativos = espacos.filter(
    (item) => item.status !== 'desativado' && item.status !== 'folga_escala',
  );
  const cobertos = ativos.filter((item) =>
    ['confirmado', 'em_andamento', 'finalizado', 'familiar'].includes(item.status),
  );
  const externos = ativos.filter((item) => item.status !== 'familiar');
  const porProfissional = new Map<
    string,
    {
      profissionalId: string;
      nome: string;
      quantidadePlantoes: number;
      totalHoras: number;
      valorPrevisto: number;
    }
  >();
  if (plantoes) {
    const vigentes = plantoes.filter((item) => !STATUS_TERMINAIS_SEM_PROJECAO.has(item.status));
    for (const plantao of vigentes) {
      const profissional = plantao.profissional;
      if (!profissional) continue;
      const atual = porProfissional.get(profissional.id) ?? {
        profissionalId: profissional.id,
        nome: profissional.nome,
        quantidadePlantoes: 0,
        totalHoras: 0,
        valorPrevisto: 0,
      };
      atual.quantidadePlantoes += 1;
      atual.totalHoras = arredondar(atual.totalHoras + plantao.duracaoHoras);
      atual.valorPrevisto = arredondar(atual.valorPrevisto + plantao.valorBruto);
      porProfissional.set(atual.profissionalId, atual);
    }
  } else {
    for (const espaco of externos) {
      const profissionais =
        espaco.profissionais ?? (espaco.profissional ? [espaco.profissional] : []);
      for (const profissional of profissionais) {
        const atual = porProfissional.get(profissional.id) ?? {
          profissionalId: profissional.id,
          nome: profissional.nome,
          quantidadePlantoes: 0,
          totalHoras: 0,
          valorPrevisto: 0,
        };
        atual.quantidadePlantoes += 1;
        atual.totalHoras = arredondar(atual.totalHoras + espaco.duracaoHoras);
        atual.valorPrevisto = arredondar(
          atual.valorPrevisto + espaco.valorPrevisto / profissionais.length,
        );
        porProfissional.set(atual.profissionalId, atual);
      }
    }
  }
  const somarFinanceiro = (status: StatusFinanceiroCalendario) =>
    arredondar(
      (plantoes ?? externos)
        .filter((item) => item.financeiro.status === status)
        .reduce((total, item) => total + item.financeiro.valor, 0),
    );
  return ResumoCalendarioSchema.parse({
    quantidadeEspacos: espacos.length,
    quantidadePlantoes: ativos.length,
    quantidadeVagos: ativos.filter((item) => item.status === 'vago').length,
    quantidadeConfirmados: cobertos.length,
    quantidadeFamiliares: ativos.filter(
      (item) => (item.familiares?.length ?? (item.familiar ? 1 : 0)) > 0,
    ).length,
    quantidadeDesativados: espacos.filter((item) => item.status === 'desativado').length,
    quantidadeFolgas: espacos.filter((item) => item.status === 'folga_escala').length,
    totalHoras: arredondar(ativos.reduce((total, item) => total + item.duracaoHoras, 0)),
    horasConfirmadas: arredondar(cobertos.reduce((total, item) => total + item.duracaoHoras, 0)),
    valorPrevisto: arredondar(externos.reduce((total, item) => total + item.valorPrevisto, 0)),
    valorPago: somarFinanceiro('pago'),
    valorPendente: somarFinanceiro('pendente'),
    valorEstornado: somarFinanceiro('estornado'),
    porProfissional: [...porProfissional.values()].sort((a, b) => a.nome.localeCompare(b.nome)),
  });
}

function garantirFamilia(usuario: Usuario) {
  if (usuario.tipo !== 'familia') {
    throw new AppError(
      ERROR_CODES.ACESSO_NEGADO,
      'O calendario por pessoa assistida e exclusivo da familia.',
      403,
    );
  }
}

function statusDoEspaco(plantao?: PlantaoCalendario): {
  status: StatusEspacoEscala;
  pendencia: string | null;
} {
  if (!plantao) return { status: 'vago', pendencia: 'Plantao vago — precisa de plantonista' };
  if (plantao.status === 'agendado') return { status: 'confirmado', pendencia: null };
  if (plantao.status === 'em_andamento') return { status: 'em_andamento', pendencia: null };
  if (plantao.status === 'finalizado') return { status: 'finalizado', pendencia: null };
  if (['convite_enviado', 'interesse_manifestado', 'em_negociacao'].includes(plantao.status)) {
    return { status: 'aguardando_confirmacao', pendencia: plantao.pendencia };
  }
  return { status: 'vago', pendencia: 'Plantao vago — precisa de plantonista' };
}

function profissionalDoPlantao(
  row: PlantaoCalendarioRow,
  profissionais: Map<string, ProfissionalCalendarioRow>,
  favoritos: Set<string>,
  historico: Set<string>,
) {
  if (!row.profissional_id) return null;
  const profissional = profissionais.get(row.profissional_id);
  if (!profissional) return null;
  return {
    id: row.profissional_id,
    nome: profissional.nome_completo,
    categoria: profissional.tipo,
    favorito: favoritos.has(row.profissional_id),
    jaAtendeu: historico.has(row.profissional_id),
    origem: 'plataforma' as const,
  };
}

export class CalendarioService implements CalendarioServiceContract {
  async buscarPreferenciaValores(usuario: Usuario, accessToken: string) {
    garantirFamilia(usuario);
    const { data, error } = await supabaseAuth(accessToken)
      .from('preferencias_calendario')
      .select('exibir_valores')
      .eq('familia_id', usuario.id)
      .maybeSingle<{ exibir_valores: 'sempre' | 'sob_demanda' }>();
    if (error) throw dadosIndisponiveis();
    return PreferenciaValoresCalendarioSchema.parse({
      exibirValores: data?.exibir_valores ?? 'sob_demanda',
    });
  }

  async atualizarPreferenciaValores(
    usuario: Usuario,
    accessToken: string,
    input: PreferenciaValoresCalendario,
  ) {
    garantirFamilia(usuario);
    const { error } = await supabaseAuth(accessToken).from('preferencias_calendario').upsert({
      familia_id: usuario.id,
      exibir_valores: input.exibirValores,
    });
    if (error) throw dadosIndisponiveis();
    return PreferenciaValoresCalendarioSchema.parse(input);
  }

  private async executarAcao(client: AuthClient, input: Record<string, unknown>) {
    const { data, error } = await client.rpc('atualizar_espaco_escala', input);
    if (error || typeof data !== 'string')
      throw error ? mapearErroAcao(error.message) : dadosIndisponiveis();
    return { id: data };
  }

  // A previa e a mesma fonte usada pela confirmacao; o frontend nao decide conflitos.
  // eslint-disable-next-line complexity
  async previsualizarEscala(
    usuario: Usuario,
    accessToken: string,
    pacienteId: string,
    input: CriarEscalaAssistenciaBody,
  ) {
    garantirFamilia(usuario);
    const gerada = gerarOcorrenciasEscala(input);
    if (gerada.ocorrencias.length === 0 || gerada.ocorrencias.length > 800) {
      throw new AppError(
        ERROR_CODES.VALIDACAO_FALHOU,
        'A configuracao deve gerar entre 1 e 800 espacos de plantao.',
        400,
      );
    }
    const client = supabaseAuth(accessToken);
    const { data: escalasData, error: escalasError } = await client
      .from('escalas_assistencia')
      .select('id,paciente_id,nome,tipo,data_inicio,data_fim,configuracao,status')
      .eq('paciente_id', pacienteId)
      .eq('familia_id', usuario.id)
      .eq('status', 'ativa')
      .returns<EscalaRow[]>();
    if (escalasError) throw dadosIndisponiveis();

    const fimProposto = input.dataFim ?? gerada.dataFimGerada;
    const ativas = (escalasData ?? []).filter((escala) =>
      periodosSobrepostos(escala.data_inicio, escala.data_fim, input.dataInicio, fimProposto),
    );
    let acao: 'criar' | 'substituir_por_24h' | 'combinar_12x36' | 'bloqueada' = 'criar';
    let mensagem: string | null = null;
    let escalaComplementarId: string | null = null;
    let impactadas = [] as EscalaRow[];

    if (input.tipo === 'vinte_quatro_horas' && ativas.length > 0) {
      acao = 'substituir_por_24h';
      impactadas = ativas;
      mensagem = 'A cobertura 24 horas substituirá as escalas ativas apresentadas abaixo.';
    } else if (input.tipo !== 'vinte_quatro_horas') {
      const cobertura24h = ativas.find((escala) => escala.tipo === 'vinte_quatro_horas');
      if (cobertura24h) {
        acao = 'bloqueada';
        impactadas = [cobertura24h];
        mensagem = 'Existe uma cobertura 24 horas ativa neste período.';
      } else {
        const faixa = faixa12x36(input.tipo);
        const tipoDuplo = tipoDuplo12x36(input.tipo);
        if (faixa && tipoDuplo) {
          const mesmaFaixa = ativas.filter((escala) => faixa12x36(escala.tipo) === faixa);
          const chaveInicio = faixa === 'diurna' ? 'horarioDiurnoInicio' : 'horarioNoturnoInicio';
          const chaveFim = faixa === 'diurna' ? 'horarioDiurnoFim' : 'horarioNoturnoFim';
          const combinaveis = mesmaFaixa.filter((escala) => {
            if (escala.tipo !== input.tipo) return false;
            const diferencaDias = Math.abs(
              Math.round(
                (dataEmMilissegundos(input.dataInicio) - dataEmMilissegundos(escala.data_inicio)) /
                  86_400_000,
              ),
            );
            return (
              diferencaDias % 2 === 1 &&
              escala.data_fim === (input.dataFim ?? null) &&
              String(escala.configuracao[chaveInicio]) === String(input[chaveInicio]) &&
              String(escala.configuracao[chaveFim]) === String(input[chaveFim])
            );
          });
          if (combinaveis.length === 1 && mesmaFaixa.length === 1) {
            acao = 'combinar_12x36';
            impactadas = combinaveis;
            escalaComplementarId = combinaveis[0]!.id;
            mensagem =
              'As alternâncias são complementares e formarão uma única cobertura com dois profissionais.';
          } else if (mesmaFaixa.length > 0) {
            acao = 'bloqueada';
            impactadas = mesmaFaixa;
            mensagem = mesmaFaixa.some((escala) => escala.tipo === tipoDuplo)
              ? 'A faixa já possui cobertura 12x36 com dois profissionais; um terceiro não é permitido.'
              : 'A escala 12x36 existente não possui alternância complementar compatível.';
          }
        }
      }
    }

    if (acao === 'criar' && ativas.length > 0) {
      acao = 'bloqueada';
      impactadas = ativas;
      mensagem =
        'Já existe uma escala ativa neste período. Encerre ou edite a escala vigente antes de criar outra.';
    }

    const idsImpactados = impactadas.map((escala) => escala.id);
    const inicioIso = `${input.dataInicio}T00:00:00-03:00`;
    const { data: espacosData, error: espacosError } = idsImpactados.length
      ? await client
          .from('espacos_escala')
          .select('id,escala_id')
          .in('escala_id', idsImpactados)
          .gte('inicio', inicioIso)
          .returns<Array<{ id: string; escala_id: string }>>()
      : { data: [] as Array<{ id: string; escala_id: string }>, error: null };
    if (espacosError) throw dadosIndisponiveis();
    const espacoIds = (espacosData ?? []).map((espaco) => espaco.id);
    const { data: plantoesData, error: plantoesError } = espacoIds.length
      ? await client
          .from('plantoes')
          .select('id,espaco_escala_id,profissional_id,status')
          .in('espaco_escala_id', espacoIds)
          .gt('fim', new Date().toISOString())
          .is('deletado_em', null)
          .not('status', 'in', '(cancelado,recusado,expirado,sem_acordo)')
          .returns<PlantaoImpactoRow[]>()
      : { data: [] as PlantaoImpactoRow[], error: null };
    if (plantoesError) throw dadosIndisponiveis();
    const profissionalIds = [
      ...new Set(
        (plantoesData ?? []).flatMap((item) =>
          item.profissional_id ? [item.profissional_id] : [],
        ),
      ),
    ];
    const { data: profissionaisData, error: profissionaisError } = profissionalIds.length
      ? await client.rpc('listar_profissionais_publicos', { p_experiencia: null })
      : { data: [] as ProfissionalCalendarioRow[], error: null };
    if (profissionaisError) throw dadosIndisponiveis();
    const nomes = new Map(
      ((profissionaisData ?? []) as ProfissionalCalendarioRow[])
        .filter((item) => profissionalIds.includes(item.usuario_id))
        .map((item) => [item.usuario_id, item.nome_completo]),
    );
    const espacoEscala = new Map((espacosData ?? []).map((item) => [item.id, item.escala_id]));
    const escalasImpactadas = impactadas.map((escala) => {
      const espacosDaEscala = (espacosData ?? []).filter((item) => item.escala_id === escala.id);
      const plantoesDaEscala = (plantoesData ?? []).filter(
        (item) => espacoEscala.get(item.espaco_escala_id) === escala.id,
      );
      const contagem = new Map<string, number>();
      for (const plantao of plantoesDaEscala) {
        if (plantao.profissional_id) {
          contagem.set(plantao.profissional_id, (contagem.get(plantao.profissional_id) ?? 0) + 1);
        }
      }
      return {
        id: escala.id,
        nome: escala.nome,
        tipo: escala.tipo,
        quantidadeEspacos: espacosDaEscala.length,
        quantidadePlantoes: plantoesDaEscala.length,
        plantaoIds: plantoesDaEscala.map((plantao) => plantao.id),
        profissionais: [...contagem.entries()].map(([id, quantidadePlantoes]) => ({
          id,
          nome: nomes.get(id) ?? 'Profissional',
          quantidadePlantoes,
        })),
      };
    });
    const quantidadePlantoesImpactados = escalasImpactadas.reduce(
      (total, escala) => total + escala.quantidadePlantoes,
      0,
    );
    const ativos = gerada.ocorrencias.filter((item) => item.status === 'vago');
    return PreviaEscalaAssistenciaSchema.parse({
      acao,
      quantidadeEspacos: gerada.ocorrencias.length,
      quantidadeAtivos: ativos.length,
      quantidadeFolgas: gerada.ocorrencias.length - ativos.length,
      totalHoras: arredondar(
        ativos.reduce(
          (total, item) =>
            total + (new Date(item.fim).getTime() - new Date(item.inicio).getTime()) / 3_600_000,
          0,
        ),
      ),
      valorPrevisto: arredondar(ativos.reduce((total, item) => total + item.valor_estimado, 0)),
      escalasImpactadas,
      quantidadePlantoesImpactados,
      podeConfirmar: acao !== 'bloqueada' && quantidadePlantoesImpactados === 0,
      mensagem,
      escalaComplementarId,
    });
  }

  // eslint-disable-next-line complexity
  async criarEscala(
    usuario: Usuario,
    accessToken: string,
    pacienteId: string,
    input: CriarEscalaAssistenciaBody,
  ) {
    garantirFamilia(usuario);
    const previa = await this.previsualizarEscala(usuario, accessToken, pacienteId, input);
    if (previa.acao === 'bloqueada') {
      throw new AppError(
        ERROR_CODES.PLANTAO_TRANSICAO_INVALIDA,
        previa.mensagem ?? 'Escala incompatível.',
        409,
        previa,
      );
    }
    if (!previa.podeConfirmar) {
      throw new AppError(
        ERROR_CODES.PLANTAO_TRANSICAO_INVALIDA,
        'Existem contratos ativos. Cancele-os pelo fluxo contratual antes de substituir a escala.',
        409,
        previa,
      );
    }
    const idsEsperados = previa.escalasImpactadas.map((escala) => escala.id).sort();
    const idsConfirmados = [...input.escalasSubstituir].sort();
    if (
      previa.acao === 'substituir_por_24h' &&
      JSON.stringify(idsEsperados) !== JSON.stringify(idsConfirmados)
    ) {
      throw new AppError(
        ERROR_CODES.PLANTAO_TRANSICAO_INVALIDA,
        'Confirme explicitamente as escalas apresentadas na prévia antes de ativar a cobertura 24 horas.',
        409,
        previa,
      );
    }
    if (
      previa.acao === 'combinar_12x36' &&
      input.combinarComEscalaId !== previa.escalaComplementarId
    ) {
      throw new AppError(
        ERROR_CODES.PLANTAO_TRANSICAO_INVALIDA,
        'Confirme a combinação das duas alternâncias 12x36.',
        409,
        previa,
      );
    }
    const gerada = gerarOcorrenciasEscala(input);
    if (gerada.ocorrencias.length === 0 || gerada.ocorrencias.length > 800) {
      throw new AppError(
        ERROR_CODES.VALIDACAO_FALHOU,
        'A configuracao deve gerar entre 1 e 800 espacos de plantao.',
        400,
      );
    }
    const client = supabaseAuth(accessToken);
    const configuracao = configuracaoSemComandos(input, gerada.dataFimGerada);
    if (previa.acao === 'combinar_12x36') {
      const novoTipo = tipoDuplo12x36(input.tipo)!;
      const configuracaoCombinada = { ...configuracao, tipo: novoTipo };
      const nome = novoTipo.includes('diurna')
        ? 'Cobertura diurna diária · 2 profissionais'
        : 'Cobertura noturna diária · 2 profissionais';
      const { data, error } = await client.rpc('combinar_escala_12x36', {
        p_escala_id: previa.escalaComplementarId,
        p_novo_tipo: novoTipo,
        p_nome: nome,
        p_configuracao: configuracaoCombinada,
        p_ocorrencias: gerada.ocorrencias,
      });
      if (error || typeof data !== 'string')
        throw error ? mapearErroAcao(error.message) : dadosIndisponiveis();
      return EscalaAssistenciaSchema.parse({
        id: data,
        pacienteId,
        nome,
        tipo: novoTipo,
        dataInicio: input.dataInicio,
        dataFim: input.dataFim ?? null,
        status: 'ativa',
        configuracao: configuracaoCombinada,
        quantidadeEspacos: gerada.ocorrencias.length,
      });
    }
    const { data, error } = await client.rpc('criar_escala_assistencia_substituindo', {
      p_paciente_id: pacienteId,
      p_nome: gerada.nome,
      p_tipo: input.tipo,
      p_data_inicio: input.dataInicio,
      p_data_fim: input.dataFim ?? null,
      p_configuracao: configuracao,
      p_ocorrencias: gerada.ocorrencias,
      p_escalas_substituir: input.escalasSubstituir,
    });
    if (error || typeof data !== 'string')
      throw error ? mapearErroAcao(error.message) : dadosIndisponiveis();
    return EscalaAssistenciaSchema.parse({
      id: data,
      pacienteId,
      nome: gerada.nome,
      tipo: input.tipo,
      dataInicio: input.dataInicio,
      dataFim: input.dataFim ?? null,
      status: 'ativa',
      configuracao,
      quantidadeEspacos: gerada.ocorrencias.length,
    });
  }

  async buscarEscala(usuario: Usuario, accessToken: string, pacienteId: string, escalaId: string) {
    garantirFamilia(usuario);
    const client = supabaseAuth(accessToken);
    const [escalaResult, quantidadeResult] = await Promise.all([
      client
        .from('escalas_assistencia')
        .select('id,paciente_id,nome,tipo,data_inicio,data_fim,configuracao,status')
        .eq('id', escalaId)
        .eq('paciente_id', pacienteId)
        .maybeSingle<EscalaRow>(),
      client
        .from('espacos_escala')
        .select('id', { count: 'exact', head: true })
        .eq('escala_id', escalaId),
    ]);
    if (escalaResult.error || quantidadeResult.error) throw dadosIndisponiveis();
    if (!escalaResult.data) {
      throw new AppError(ERROR_CODES.NAO_ENCONTRADO, 'Escala nao encontrada.', 404);
    }
    const row = escalaResult.data;
    return EscalaAssistenciaSchema.parse({
      id: row.id,
      pacienteId: row.paciente_id,
      nome: row.nome,
      tipo: row.tipo,
      dataInicio: row.data_inicio,
      dataFim: row.data_fim,
      status: row.status,
      configuracao: row.configuracao,
      quantidadeEspacos: quantidadeResult.count ?? 0,
    });
  }

  async atualizarEscala(
    usuario: Usuario,
    accessToken: string,
    pacienteId: string,
    escalaId: string,
    input: CriarEscalaAssistenciaBody,
  ) {
    garantirFamilia(usuario);
    const escalaAtual = await this.buscarEscala(usuario, accessToken, pacienteId, escalaId);
    if (escalaAtual.status === 'encerrada') {
      throw new AppError(
        ERROR_CODES.PLANTAO_TRANSICAO_INVALIDA,
        'A escala está encerrada. Use a ação “Ativar esta escala” para iniciar uma nova vigência.',
        409,
      );
    }
    const gerada = gerarOcorrenciasEscala(input);
    if (gerada.ocorrencias.length === 0 || gerada.ocorrencias.length > 800) {
      throw new AppError(
        ERROR_CODES.VALIDACAO_FALHOU,
        'A configuracao deve gerar entre 1 e 800 espacos de plantao.',
        400,
      );
    }
    const configuracao = configuracaoSemComandos(input, gerada.dataFimGerada);
    const { data, error } = await supabaseAuth(accessToken).rpc('editar_escala_assistencia', {
      p_escala_id: escalaId,
      p_paciente_id: pacienteId,
      p_nome: gerada.nome,
      p_tipo: input.tipo,
      p_data_inicio: input.dataInicio,
      p_data_fim: input.dataFim ?? null,
      p_configuracao: configuracao,
      p_ocorrencias: gerada.ocorrencias,
    });
    if (error || typeof data !== 'string')
      throw error ? mapearErroAcao(error.message) : dadosIndisponiveis();
    return EscalaAssistenciaSchema.parse({
      id: data,
      pacienteId,
      nome: gerada.nome,
      tipo: input.tipo,
      dataInicio: input.dataInicio,
      dataFim: input.dataFim ?? null,
      status: 'ativa',
      configuracao,
      quantidadeEspacos: gerada.ocorrencias.length,
    });
  }

  async encerrarEscala(
    usuario: Usuario,
    accessToken: string,
    pacienteId: string,
    escalaId: string,
  ) {
    garantirFamilia(usuario);
    const { data, error } = await supabaseAuth(accessToken).rpc('encerrar_escala_assistencia', {
      p_escala_id: escalaId,
      p_paciente_id: pacienteId,
    });
    if (error || typeof data !== 'string')
      throw error ? mapearErroAcao(error.message) : dadosIndisponiveis();
    return { id: data };
  }

  async ativarEscala(
    usuario: Usuario,
    accessToken: string,
    pacienteId: string,
    escalaId: string,
    input: AtivarEscalaAssistenciaBody,
  ) {
    garantirFamilia(usuario);
    const escala = await this.buscarEscala(usuario, accessToken, pacienteId, escalaId);
    const configuracaoAnterior = CriarEscalaAssistenciaBodySchema.parse(escala.configuracao);
    const fimAnterior = configuracaoAnterior.dataFim ?? escala.dataFim ?? escala.dataInicio;
    const duracaoDias = Math.max(
      0,
      Math.round(
        (dataEmMilissegundos(fimAnterior) - dataEmMilissegundos(configuracaoAnterior.dataInicio)) /
          86_400_000,
      ),
    );
    const configuracaoAtiva = CriarEscalaAssistenciaBodySchema.parse({
      ...configuracaoAnterior,
      dataInicio: input.dataInicio,
      dataFim: dataSomada(input.dataInicio, duracaoDias),
      escalasSubstituir: [],
      combinarComEscalaId: undefined,
    });
    const gerada = gerarOcorrenciasEscala(configuracaoAtiva);
    const configuracao = configuracaoSemComandos(configuracaoAtiva, gerada.dataFimGerada);
    const { data, error } = await supabaseAuth(accessToken).rpc('ativar_escala_assistencia', {
      p_escala_id: escalaId,
      p_paciente_id: pacienteId,
      p_data_inicio: configuracaoAtiva.dataInicio,
      p_data_fim: configuracaoAtiva.dataFim ?? null,
      p_configuracao: configuracao,
      p_ocorrencias: gerada.ocorrencias,
    });
    if (error || typeof data !== 'string')
      throw error ? mapearErroAcao(error.message) : dadosIndisponiveis();
    return EscalaAssistenciaSchema.parse({
      id: data,
      pacienteId,
      nome: escala.nome,
      tipo: escala.tipo,
      dataInicio: configuracaoAtiva.dataInicio,
      dataFim: configuracaoAtiva.dataFim ?? null,
      status: 'ativa',
      configuracao,
      quantidadeEspacos: gerada.ocorrencias.length,
    });
  }

  async excluirEscala(usuario: Usuario, accessToken: string, pacienteId: string, escalaId: string) {
    garantirFamilia(usuario);
    const { data, error } = await supabaseAuth(accessToken).rpc('excluir_escala_assistencia', {
      p_escala_id: escalaId,
      p_paciente_id: pacienteId,
    });
    if (error || typeof data !== 'string')
      throw error ? mapearErroAcao(error.message) : dadosIndisponiveis();
    return { id: data };
  }

  async escalarFamiliar(
    usuario: Usuario,
    accessToken: string,
    espacoId: string,
    input: EscalarFamiliarBody,
  ) {
    garantirFamilia(usuario);
    const { data, error } = await supabaseAuth(accessToken).rpc('escalar_familiar_espaco', {
      p_espaco_id: espacoId,
      p_nome: input.nome,
      p_vinculo: input.vinculo,
      p_telefone: input.telefone,
      p_observacao: input.observacao,
    });
    if (error || typeof data !== 'string')
      throw error ? mapearErroAcao(error.message) : dadosIndisponiveis();
    return { id: data };
  }

  async removerFamiliar(usuario: Usuario, accessToken: string, espacoId: string) {
    garantirFamilia(usuario);
    return this.executarAcao(supabaseAuth(accessToken), {
      p_espaco_id: espacoId,
      p_acao: 'remover_familiar',
      p_texto: null,
    });
  }

  async desativar(
    usuario: Usuario,
    accessToken: string,
    espacoId: string,
    input: DesativarEspacoBody,
  ) {
    garantirFamilia(usuario);
    return this.executarAcao(supabaseAuth(accessToken), {
      p_espaco_id: espacoId,
      p_acao: 'desativar',
      p_texto: input.motivo,
    });
  }

  async reativar(usuario: Usuario, accessToken: string, espacoId: string) {
    garantirFamilia(usuario);
    return this.executarAcao(supabaseAuth(accessToken), {
      p_espaco_id: espacoId,
      p_acao: 'reativar',
      p_texto: null,
    });
  }

  async atualizarObservacao(
    usuario: Usuario,
    accessToken: string,
    espacoId: string,
    input: AtualizarObservacaoEspacoBody,
  ) {
    garantirFamilia(usuario);
    return this.executarAcao(supabaseAuth(accessToken), {
      p_espaco_id: espacoId,
      p_acao: 'observacao',
      p_texto: input.observacao,
    });
  }

  async atualizarHorario(
    usuario: Usuario,
    accessToken: string,
    espacoId: string,
    input: AtualizarHorarioEspacoBody,
  ) {
    garantirFamilia(usuario);
    const { data, error } = await supabaseAuth(accessToken).rpc('editar_horario_espaco_escala', {
      p_espaco_id: espacoId,
      p_inicio: input.inicio,
      p_fim: input.fim,
    });
    if (error || typeof data !== 'string')
      throw error ? mapearErroAcao(error.message) : dadosIndisponiveis();
    return { id: data };
  }

  // O calendario concilia plano de cobertura, contratos, profissionais e pagamentos.
  // eslint-disable-next-line complexity
  async buscar(usuario: Usuario, accessToken: string, pacienteId: string, query: CalendarioQuery) {
    garantirFamilia(usuario);
    const client = supabaseAuth(accessToken);
    const { data: paciente, error: pacienteError } = await client
      .from('pacientes')
      .select('id,nome_completo')
      .eq('id', pacienteId)
      .eq('familia_id', usuario.id)
      .is('deletado_em', null)
      .maybeSingle<PacienteCalendarioRow>();
    if (pacienteError) throw dadosIndisponiveis();
    if (!paciente) {
      throw new AppError(
        ERROR_CODES.PACIENTE_NAO_ENCONTRADO,
        'Cliente assistido nao encontrado.',
        404,
      );
    }

    const [plantoesResult, espacosResult, escalasResult] = await Promise.all([
      client
        .from('plantoes')
        .select(
          'id,paciente_id,profissional_id,espaco_escala_id,tipo_solicitacao,modo_escala,status,inicio,fim,duracao_horas,valor_bruto',
        )
        .eq('paciente_id', pacienteId)
        .lt('inicio', query.fim)
        .gt('fim', query.inicio)
        .is('deletado_em', null)
        .order('inicio', { ascending: true })
        .returns<PlantaoCalendarioRow[]>(),
      client
        .from('espacos_escala')
        .select(
          'id,escala_id,paciente_id,inicio,fim,tipo_turno,status,valor_estimado,familiar_nome,familiar_vinculo,familiar_telefone,observacao,motivo_desativacao',
        )
        .eq('paciente_id', pacienteId)
        .lt('inicio', query.fim)
        .gt('fim', query.inicio)
        .order('inicio', { ascending: true })
        .returns<EspacoRow[]>(),
      client
        .from('escalas_assistencia')
        .select('id,paciente_id,nome,tipo,data_inicio,data_fim,configuracao,status')
        .eq('paciente_id', pacienteId)
        .order('data_inicio', { ascending: true })
        .returns<EscalaRow[]>(),
    ]);
    if (plantoesResult.error || espacosResult.error || escalasResult.error) {
      throw dadosIndisponiveis();
    }

    const rows = plantoesResult.data ?? [];
    const plantaoIds = rows.map((item) => item.id);
    const espacoIds = (espacosResult.data ?? []).map((item) => item.id);
    const profissionalIds = [
      ...new Set(rows.flatMap((item) => (item.profissional_id ? [item.profissional_id] : []))),
    ];
    const [
      pagamentosResult,
      profissionaisResult,
      favoritosResult,
      historicoResult,
      familiaresResult,
    ] = await Promise.all([
      plantaoIds.length
        ? client
            .from('pagamentos')
            .select('plantao_id,status,valor_bruto')
            .in('plantao_id', plantaoIds)
            .returns<PagamentoCalendarioRow[]>()
        : Promise.resolve({ data: [] as PagamentoCalendarioRow[], error: null }),
      profissionalIds.length
        ? client.rpc('listar_profissionais_publicos', { p_experiencia: null })
        : Promise.resolve({ data: [] as ProfissionalCalendarioRow[], error: null }),
      profissionalIds.length
        ? client
            .from('favoritos')
            .select('profissional_id')
            .eq('familia_id', usuario.id)
            .in('profissional_id', profissionalIds)
            .returns<Array<{ profissional_id: string }>>()
        : Promise.resolve({ data: [] as Array<{ profissional_id: string }>, error: null }),
      profissionalIds.length
        ? client
            .from('plantoes')
            .select('profissional_id')
            .eq('paciente_id', pacienteId)
            .eq('status', 'finalizado')
            .in('profissional_id', profissionalIds)
            .is('deletado_em', null)
            .returns<Array<{ profissional_id: string }>>()
        : Promise.resolve({ data: [] as Array<{ profissional_id: string }>, error: null }),
      espacoIds.length
        ? client
            .from('coberturas_familiares_espaco')
            .select('espaco_id,nome,vinculo,telefone')
            .in('espaco_id', espacoIds)
            .eq('ativo', true)
            .returns<CoberturaFamiliarRow[]>()
        : Promise.resolve({ data: [] as CoberturaFamiliarRow[], error: null }),
    ]);
    if (
      pagamentosResult.error ||
      profissionaisResult.error ||
      favoritosResult.error ||
      historicoResult.error ||
      familiaresResult.error
    ) {
      throw dadosIndisponiveis();
    }

    const pagamentos = new Map(
      (pagamentosResult.data ?? []).map((item) => [item.plantao_id, item]),
    );
    const profissionais = new Map(
      ((profissionaisResult.data ?? []) as ProfissionalCalendarioRow[])
        .filter((item) => profissionalIds.includes(item.usuario_id))
        .map((item) => [item.usuario_id, item]),
    );
    const favoritos = new Set((favoritosResult.data ?? []).map((item) => item.profissional_id));
    const historico = new Set((historicoResult.data ?? []).map((item) => item.profissional_id));
    const familiaresPorEspaco = new Map<string, CoberturaFamiliarRow[]>();
    for (const familiar of familiaresResult.data ?? []) {
      familiaresPorEspaco.set(familiar.espaco_id, [
        ...(familiaresPorEspaco.get(familiar.espaco_id) ?? []),
        familiar,
      ]);
    }

    const plantoes = rows.map((row) => {
      const pagamento = pagamentos.get(row.id);
      return PlantaoCalendarioSchema.parse({
        id: row.id,
        pacienteId: row.paciente_id,
        inicio: row.inicio,
        fim: row.fim,
        duracaoHoras: Number(row.duracao_horas),
        valorBruto: Number(row.valor_bruto),
        tipoSolicitacao: row.tipo_solicitacao,
        modoEscala: row.modo_escala,
        status: row.status,
        ...derivarStatusVisual(row.status),
        profissional: profissionalDoPlantao(row, profissionais, favoritos, historico),
        financeiro: {
          status: derivarStatusFinanceiro(pagamento?.status),
          valor: Number(pagamento?.valor_bruto ?? row.valor_bruto),
        },
      });
    });
    const plantoesPorEspaco = new Map<string, PlantaoCalendario[]>();
    for (const row of rows) {
      if (!row.espaco_escala_id || STATUS_TERMINAIS_SEM_PROJECAO.has(row.status)) continue;
      const plantao = plantoes.find((item) => item.id === row.id)!;
      plantoesPorEspaco.set(row.espaco_escala_id, [
        ...(plantoesPorEspaco.get(row.espaco_escala_id) ?? []),
        plantao,
      ]);
    }

    // O estado final concilia slot, familiar, contrato e financeiro.
    // eslint-disable-next-line complexity
    const espacosPlanejados = (espacosResult.data ?? []).map((row) => {
      const plantoesDoEspaco = plantoesPorEspaco.get(row.id) ?? [];
      const plantao =
        plantoesDoEspaco.find((item) => item.status === 'em_andamento') ??
        plantoesDoEspaco.find((item) => item.status === 'agendado') ??
        plantoesDoEspaco.find((item) => item.status === 'finalizado') ??
        plantoesDoEspaco[0];
      const visual = statusDoEspaco(plantao);
      const familiaresEntidade = (familiaresPorEspaco.get(row.id) ?? []).map((item) => ({
        nome: item.nome,
        vinculo: item.vinculo,
        telefone: item.telefone,
      }));
      const familiarLegado =
        row.familiar_nome && row.familiar_vinculo && row.familiar_telefone
          ? {
              nome: row.familiar_nome,
              vinculo: row.familiar_vinculo,
              telefone: row.familiar_telefone,
            }
          : null;
      const familiares =
        familiaresEntidade.length > 0 ? familiaresEntidade : familiarLegado ? [familiarLegado] : [];
      const familiar = familiares[0] ?? null;
      const profissionais = plantoesDoEspaco.flatMap((item) =>
        item.profissional ? [item.profissional] : [],
      );
      const valorExterno = plantoesDoEspaco.reduce((total, item) => total + item.valorBruto, 0);
      const status =
        row.status === 'folga_escala'
          ? 'folga_escala'
          : row.status === 'desativado'
            ? 'desativado'
            : profissionais.length === 0 && familiar
              ? 'familiar'
              : visual.status;
      return EspacoEscalaCalendarioSchema.parse({
        id: row.id,
        escalaId: row.escala_id,
        pacienteId: row.paciente_id,
        inicio: row.inicio,
        fim: row.fim,
        duracaoHoras: (new Date(row.fim).getTime() - new Date(row.inicio).getTime()) / 3_600_000,
        tipoTurno: row.tipo_turno,
        status,
        plantaoId: plantao?.id ?? null,
        plantaoIds: plantoesDoEspaco.map((item) => item.id),
        profissional: plantao?.profissional ?? null,
        profissionais,
        familiar,
        familiares,
        observacao: row.observacao,
        motivoDesativacao: row.motivo_desativacao,
        pendencia:
          status === 'folga_escala'
            ? 'Folga da escala 12x36'
            : status === 'desativado'
              ? row.motivo_desativacao
              : status === 'familiar'
                ? null
                : visual.pendencia,
        coberturaPendente:
          familiares.length === 0 && (status === 'vago' || status === 'aguardando_confirmacao'),
        motivoPendencia:
          familiares.length === 0 && (status === 'vago' || status === 'aguardando_confirmacao')
            ? visual.pendencia
            : null,
        valorPrevisto:
          status === 'desativado' || status === 'folga_escala' || profissionais.length === 0
            ? 0
            : valorExterno || Number(row.valor_estimado),
        financeiro: plantao
          ? {
              status: plantoesDoEspaco.some((item) => item.financeiro.status === 'pendente')
                ? 'pendente'
                : plantao.financeiro.status,
              valor: plantoesDoEspaco.reduce((total, item) => total + item.financeiro.valor, 0),
            }
          : { status: 'nao_gerado', valor: 0 },
      });
    });
    const espacosAvulsos = rows
      .filter((row) => !row.espaco_escala_id && !STATUS_TERMINAIS_SEM_PROJECAO.has(row.status))
      .map((row) => {
        const plantao = plantoes.find((item) => item.id === row.id)!;
        const visual = statusDoEspaco(plantao);
        return EspacoEscalaCalendarioSchema.parse({
          id: row.id,
          escalaId: null,
          pacienteId: row.paciente_id,
          inicio: row.inicio,
          fim: row.fim,
          duracaoHoras: Number(row.duracao_horas),
          tipoTurno: 'avulso',
          status: visual.status,
          plantaoId: row.id,
          plantaoIds: [row.id],
          profissional: plantao.profissional,
          profissionais: plantao.profissional ? [plantao.profissional] : [],
          familiar: null,
          familiares: [],
          observacao: '',
          motivoDesativacao: null,
          pendencia: visual.pendencia,
          coberturaPendente: visual.status === 'vago' || visual.status === 'aguardando_confirmacao',
          motivoPendencia: visual.pendencia,
          valorPrevisto: plantao.valorBruto,
          financeiro: plantao.financeiro,
        });
      });
    const espacos = [...espacosPlanejados, ...espacosAvulsos].sort((a, b) =>
      a.inicio.localeCompare(b.inicio),
    );
    const quantidadePorEscala = new Map<string, number>();
    for (const espaco of espacosPlanejados) {
      if (espaco.escalaId) {
        quantidadePorEscala.set(
          espaco.escalaId,
          (quantidadePorEscala.get(espaco.escalaId) ?? 0) + 1,
        );
      }
    }
    const escalas = (escalasResult.data ?? []).map((row) =>
      EscalaAssistenciaSchema.parse({
        id: row.id,
        pacienteId: row.paciente_id,
        nome: row.nome,
        tipo: row.tipo,
        dataInicio: row.data_inicio,
        dataFim: row.data_fim,
        status: row.status,
        configuracao: row.configuracao,
        quantidadeEspacos: quantidadePorEscala.get(row.id) ?? 0,
      }),
    );

    return CalendarioAssistenciaSchema.parse({
      paciente: { id: paciente.id, nome: paciente.nome_completo },
      inicio: query.inicio,
      fim: query.fim,
      fusoHorario: 'America/Sao_Paulo',
      visao: query.visao,
      escalas,
      espacos,
      plantoes,
      resumo: agregarResumoEspacos(espacos, plantoes),
      coberturaPlanejadaDisponivel: true,
    });
  }
}
