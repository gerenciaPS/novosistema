import {
  CasaGestaoMensalSchema,
  EspacoGestaoMensalSchema,
  HistoricoEspacoGestaoSchema,
  PagadorEscalaSchema,
  VinculoGestorFamiliaSchema,
  type CasaGestaoMensal,
  type EspacoGestaoMensal,
  type HistoricoEspacoGestao,
  type PagadorEscala,
  type VinculoGestorFamilia,
} from '@quero-cuidar/shared';

export interface CasaGestaoMensalRow {
  paciente_id: string;
  paciente_nome: string;
  familia_id: string;
  configuracao_id: string | null;
  modalidade: CasaGestaoMensal['modalidade'];
  dias_semana: number[] | null;
  horario_dia_inicio: string | null;
  horario_dia_fim: string | null;
  horario_noite_inicio: string | null;
  horario_noite_fim: string | null;
  valor_padrao: number | string | null;
  pagador_padrao_id: string | null;
}

export interface EspacoGestaoMensalRow {
  competencia_id: string;
  competencia_status: EspacoGestaoMensal['competenciaStatus'];
  espaco_id: string;
  inicio: string;
  fim: string;
  tipo_turno: EspacoGestaoMensal['tipoTurno'];
  origem: EspacoGestaoMensal['origem'];
  espaco_status: EspacoGestaoMensal['espacoStatus'];
  valor_estimado: number | string;
  plantao_id: string | null;
  plantao_status: string | null;
  profissional_id: string | null;
  profissional_nome: string | null;
  categoria: string | null;
  valor_bruto: number | string | null;
  pagador_id: string | null;
  quem_paga: EspacoGestaoMensal['quemPaga'];
  destinatario_nota: EspacoGestaoMensal['destinatarioNota'];
  transporte_tipo: EspacoGestaoMensal['transporteTipo'];
  transporte_valor: number | string | null;
  observacoes: string | null;
  possui_historico: boolean;
}

export interface HistoricoEspacoGestaoRow {
  id: string;
  acao: string;
  ator_email: string | null;
  motivo_codigo: string | null;
  motivo_texto: string | null;
  campos_alterados: unknown;
  estado_anterior: Record<string, unknown>;
  estado_novo: Record<string, unknown>;
  criado_em: string;
}

export interface VinculoRow {
  id: string;
  gestor_id: string;
  gestor_nome: string;
  gestor_email: string;
  familia_id: string;
  familia_nome: string;
  familia_email: string;
  origem: 'administrador' | 'familia';
  status: 'ativo' | 'revogado';
  contato_endereco: boolean;
  preferencias_rotina: boolean;
  criado_em: string;
  revogado_em: string | null;
}

export interface PagadorRow {
  id: string;
  tipo: 'empresa' | 'familia';
  nome: string;
  documento: string | null;
  documento_cadastrado: boolean;
  familia_id: string | null;
  status: 'pendente' | 'ativo' | 'inativo';
}

export interface ProfissionalGestaoRow {
  id: string;
  nome: string;
  categoria: 'cuidador' | 'tecnico' | 'enfermeiro';
}

export interface PlantaoSemanaRow {
  id: string;
  paciente_id: string;
  paciente_nome: string;
  profissional_id: string;
  pagador_id: string;
  inicio: string;
  fim: string;
  data_local: string;
  turno: 'diurno' | 'noturno';
  status: string;
  convite_pendente: boolean;
  confirmado_no_limite: boolean;
  excede_limite_semanal: boolean;
  risco_confirmado: boolean;
  confirmados_na_semana: number;
  pendentes_na_semana: number;
}

export interface EspacoSemanaRow {
  id: string;
  paciente_id: string;
  paciente_nome: string;
  pagador_id: string;
  inicio: string;
  fim: string;
  data_local: string;
  turno: 'diurno' | 'noturno';
  status: 'vago' | 'familiar' | 'desativado' | 'folga_escala';
  disponivel: boolean;
}

export interface EspacoFechamentoRow {
  id: string;
  paciente_id: string;
  paciente_nome: string;
  pagador_id: string;
  inicio: string;
  fim: string;
  data_local: string;
  turno: 'diurno' | 'noturno';
  situacao: 'aberto' | 'nao_necessario' | 'coberto' | 'desativado' | 'folga';
  pode_alterar_necessidade: boolean;
}

export interface AceiteRiscoRow {
  plantao_id: string;
  quantidade_confirmada: number;
  semana_inicio: string;
  confirmado_em: string;
}

export function mapVinculo(row: VinculoRow): VinculoGestorFamilia {
  return VinculoGestorFamiliaSchema.parse({
    id: row.id,
    gestorId: row.gestor_id,
    gestorNome: row.gestor_nome,
    gestorEmail: row.gestor_email,
    familiaId: row.familia_id,
    familiaNome: row.familia_nome,
    familiaEmail: row.familia_email,
    origem: row.origem,
    status: row.status,
    contatoEndereco: row.contato_endereco,
    preferenciasRotina: row.preferencias_rotina,
    criadoEm: row.criado_em,
    revogadoEm: row.revogado_em,
  });
}

export function mapPagador(row: PagadorRow): PagadorEscala {
  return PagadorEscalaSchema.parse({
    id: row.id,
    tipo: row.tipo,
    nome: row.nome,
    documento: row.documento,
    documentoCadastrado: row.documento_cadastrado,
    familiaId: row.familia_id,
    status: row.status,
  });
}

function normalizeTime(value: string | null) {
  return value ? value.slice(0, 5) : null;
}

export function mapCasaGestaoMensal(row: CasaGestaoMensalRow): CasaGestaoMensal {
  return CasaGestaoMensalSchema.parse({
    pacienteId: row.paciente_id,
    pacienteNome: row.paciente_nome,
    familiaId: row.familia_id,
    configuracaoId: row.configuracao_id,
    modalidade: row.modalidade,
    diasSemana: row.dias_semana ?? [],
    horarioDiaInicio: normalizeTime(row.horario_dia_inicio),
    horarioDiaFim: normalizeTime(row.horario_dia_fim),
    horarioNoiteInicio: normalizeTime(row.horario_noite_inicio),
    horarioNoiteFim: normalizeTime(row.horario_noite_fim),
    valorPadrao: row.valor_padrao === null ? null : Number(row.valor_padrao),
    pagadorPadraoId: row.pagador_padrao_id,
  });
}

export function mapEspacoGestaoMensal(row: EspacoGestaoMensalRow): EspacoGestaoMensal {
  return EspacoGestaoMensalSchema.parse({
    competenciaId: row.competencia_id,
    competenciaStatus: row.competencia_status,
    espacoId: row.espaco_id,
    inicio: row.inicio,
    fim: row.fim,
    tipoTurno: row.tipo_turno,
    origem: row.origem,
    espacoStatus: row.espaco_status,
    valorEstimado: Number(row.valor_estimado),
    plantaoId: row.plantao_id,
    plantaoStatus: row.plantao_status,
    profissionalId: row.profissional_id,
    profissionalNome: row.profissional_nome,
    categoria: row.categoria,
    valorBruto: row.valor_bruto === null ? null : Number(row.valor_bruto),
    pagadorId: row.pagador_id,
    quemPaga: row.quem_paga,
    destinatarioNota: row.destinatario_nota,
    transporteTipo: row.transporte_tipo,
    transporteValor: row.transporte_valor === null ? null : Number(row.transporte_valor),
    observacoes: row.observacoes,
    possuiHistorico: row.possui_historico,
  });
}

export function mapHistoricoEspacoGestao(row: HistoricoEspacoGestaoRow): HistoricoEspacoGestao {
  return HistoricoEspacoGestaoSchema.parse({
    id: row.id,
    acao: row.acao,
    atorEmail: row.ator_email,
    motivoCodigo: row.motivo_codigo,
    motivoTexto: row.motivo_texto,
    camposAlterados: Array.isArray(row.campos_alterados) ? row.campos_alterados : [],
    estadoAnterior: row.estado_anterior ?? {},
    estadoNovo: row.estado_novo ?? {},
    criadoEm: row.criado_em,
  });
}

export function somarDias(data: string, dias: number) {
  const value = new Date(`${data}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() + dias);
  return value.toISOString().slice(0, 10);
}
