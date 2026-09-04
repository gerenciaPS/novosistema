import type {
  ExtratoFinanceiroItem,
  ProjecaoSemanal,
  ResumoFinanceiroFamilia,
  ResumoFinanceiroProfissional,
  Usuario,
} from '@quero-cuidar/shared';

export type MovimentoFinanceiro = ExtratoFinanceiroItem;

export interface PlantaoProjetado {
  plantaoId: string;
  inicio: string;
  valorLiquido: number;
  status: 'agendado' | 'em_andamento';
}

export interface IntervaloFinanceiro {
  inicio: string;
  fim: string;
}

export interface FinanceiroRepository {
  listarPagamentosFamilia: (
    usuarioId: string,
    intervalo: IntervaloFinanceiro,
  ) => Promise<MovimentoFinanceiro[]>;
  listarPagamentosProfissional: (
    usuarioId: string,
    intervalo: IntervaloFinanceiro,
  ) => Promise<MovimentoFinanceiro[]>;
  listarProjecaoProfissional: (
    usuarioId: string,
    intervalo: IntervaloFinanceiro,
  ) => Promise<PlantaoProjetado[]>;
}

export type FinanceiroRepositoryFactory = (accessToken: string) => FinanceiroRepository;

export interface FinanceiroServiceContract {
  resumoFamilia: (
    usuario: Usuario,
    accessToken: string,
    mes?: string,
  ) => Promise<ResumoFinanceiroFamilia>;
  extratoFamilia: (
    usuario: Usuario,
    accessToken: string,
    mes?: string,
  ) => Promise<ExtratoFinanceiroItem[]>;
  resumoProfissional: (
    usuario: Usuario,
    accessToken: string,
    mes?: string,
  ) => Promise<ResumoFinanceiroProfissional>;
  extratoProfissional: (
    usuario: Usuario,
    accessToken: string,
    mes?: string,
  ) => Promise<ExtratoFinanceiroItem[]>;
  projecaoSemanal: (usuario: Usuario, accessToken: string, now?: Date) => Promise<ProjecaoSemanal>;
}
