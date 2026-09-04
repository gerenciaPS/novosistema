import {
  PagadorEscalaSchema,
  VinculoGestorFamiliaSchema,
  type PagadorEscala,
  type VinculoGestorFamilia,
} from '@quero-cuidar/shared';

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

export function somarDias(data: string, dias: number) {
  const value = new Date(`${data}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() + dias);
  return value.toISOString().slice(0, 10);
}
