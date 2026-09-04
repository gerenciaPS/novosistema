import {
  ERROR_CODES,
  ExtratoFinanceiroItemSchema,
  MesFinanceiroSchema,
  ProjecaoSemanalSchema,
  ResumoFinanceiroFamiliaSchema,
  ResumoFinanceiroProfissionalSchema,
  type ExtratoFinanceiroItem,
  type Usuario,
} from '@quero-cuidar/shared';

import { AppError } from '../../shared/errors/app-error';
import { criarFinanceiroRepository } from './financeiro.repository';
import type {
  FinanceiroRepositoryFactory,
  FinanceiroServiceContract,
  MovimentoFinanceiro,
} from './financeiro.types';

const TIPOS_PROFISSIONAIS = new Set(['cuidador', 'tecnico', 'enfermeiro', 'assistente']);
const STATUS_PAGOS = new Set(['RECEIVED', 'CONFIRMED']);
const STATUS_ESTORNADOS = new Set(['REFUNDED', 'CHARGEBACK']);
const STATUS_PENDENTES = new Set(['PENDING', 'OVERDUE']);

function arredondarMoeda(valor: number) {
  return Math.round((valor + Number.EPSILON) * 100) / 100;
}

function somar(
  itens: MovimentoFinanceiro[],
  campo: 'valorBruto' | 'taxaPlataforma' | 'valorLiquido',
) {
  return arredondarMoeda(itens.reduce((total, item) => total + item[campo], 0));
}

export function mesFinanceiroAtual(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(now);
  const year = parts.find((part) => part.type === 'year')?.value;
  const month = parts.find((part) => part.type === 'month')?.value;
  return MesFinanceiroSchema.parse(`${year}-${month}`);
}

export function intervaloDoMes(mes: string) {
  const parsed = MesFinanceiroSchema.parse(mes);
  const [year, month] = parsed.split('-').map(Number) as [number, number];
  const nextYear = month === 12 ? year + 1 : year;
  const nextMonth = month === 12 ? 1 : month + 1;
  return {
    inicio: `${parsed}-01T00:00:00-03:00`,
    fim: `${nextYear}-${String(nextMonth).padStart(2, '0')}-01T00:00:00-03:00`,
  };
}

export function agregarResumoFamilia(mes: string, movimentos: MovimentoFinanceiro[]) {
  const pagos = movimentos.filter((item) => STATUS_PAGOS.has(item.statusPagamento));
  const estornados = movimentos.filter((item) => STATUS_ESTORNADOS.has(item.statusPagamento));
  const pendentes = movimentos.filter((item) => STATUS_PENDENTES.has(item.statusPagamento));
  return ResumoFinanceiroFamiliaSchema.parse({
    mes,
    totalPago: somar(pagos, 'valorBruto'),
    totalEstornado: somar(estornados, 'valorBruto'),
    totalPendente: somar(pendentes, 'valorBruto'),
    quantidadePagos: pagos.length,
    quantidadeEstornos: estornados.length,
    quantidadePendentes: pendentes.length,
  });
}

export function agregarResumoProfissional(mes: string, movimentos: MovimentoFinanceiro[]) {
  const pagos = movimentos.filter((item) => STATUS_PAGOS.has(item.statusPagamento));
  const transferidos = pagos.filter((item) => item.repasseStatus === 'concluido');
  const totalLiquido = somar(pagos, 'valorLiquido');
  const totalTransferido = somar(transferidos, 'valorLiquido');
  return ResumoFinanceiroProfissionalSchema.parse({
    mes,
    totalBruto: somar(pagos, 'valorBruto'),
    totalTaxa: somar(pagos, 'taxaPlataforma'),
    totalLiquido,
    totalTransferido,
    totalAReceber: arredondarMoeda(Math.max(0, totalLiquido - totalTransferido)),
    quantidadePagos: pagos.length,
    quantidadeTransferidos: transferidos.length,
  });
}

function garantirFamilia(usuario: Usuario) {
  if (usuario.tipo !== 'familia') {
    throw new AppError(ERROR_CODES.ACESSO_NEGADO, 'Este painel e exclusivo da familia.', 403);
  }
}

function garantirProfissional(usuario: Usuario) {
  if (!TIPOS_PROFISSIONAIS.has(usuario.tipo)) {
    throw new AppError(ERROR_CODES.ACESSO_NEGADO, 'Este painel e exclusivo do profissional.', 403);
  }
}

export class FinanceiroService implements FinanceiroServiceContract {
  constructor(
    private readonly repositoryFactory: FinanceiroRepositoryFactory = criarFinanceiroRepository,
  ) {}

  private mes(mes?: string) {
    return MesFinanceiroSchema.parse(mes ?? mesFinanceiroAtual());
  }

  private validarExtrato(movimentos: MovimentoFinanceiro[]): ExtratoFinanceiroItem[] {
    return movimentos.map((item) => ExtratoFinanceiroItemSchema.parse(item));
  }

  async resumoFamilia(usuario: Usuario, accessToken: string, mes?: string) {
    garantirFamilia(usuario);
    const mesSelecionado = this.mes(mes);
    const movimentos = await this.repositoryFactory(accessToken).listarPagamentosFamilia(
      usuario.id,
      intervaloDoMes(mesSelecionado),
    );
    return agregarResumoFamilia(mesSelecionado, movimentos);
  }

  async extratoFamilia(usuario: Usuario, accessToken: string, mes?: string) {
    garantirFamilia(usuario);
    const mesSelecionado = this.mes(mes);
    return this.validarExtrato(
      await this.repositoryFactory(accessToken).listarPagamentosFamilia(
        usuario.id,
        intervaloDoMes(mesSelecionado),
      ),
    );
  }

  async resumoProfissional(usuario: Usuario, accessToken: string, mes?: string) {
    garantirProfissional(usuario);
    const mesSelecionado = this.mes(mes);
    const movimentos = await this.repositoryFactory(accessToken).listarPagamentosProfissional(
      usuario.id,
      intervaloDoMes(mesSelecionado),
    );
    return agregarResumoProfissional(mesSelecionado, movimentos);
  }

  async extratoProfissional(usuario: Usuario, accessToken: string, mes?: string) {
    garantirProfissional(usuario);
    const mesSelecionado = this.mes(mes);
    return this.validarExtrato(
      await this.repositoryFactory(accessToken).listarPagamentosProfissional(
        usuario.id,
        intervaloDoMes(mesSelecionado),
      ),
    );
  }

  async projecaoSemanal(usuario: Usuario, accessToken: string, now = new Date()) {
    garantirProfissional(usuario);
    const inicio = now.toISOString();
    const fim = new Date(now.getTime() + 7 * 24 * 60 * 60_000).toISOString();
    const plantoes = await this.repositoryFactory(accessToken).listarProjecaoProfissional(
      usuario.id,
      { inicio, fim },
    );
    return ProjecaoSemanalSchema.parse({
      inicio,
      fim,
      quantidade: plantoes.length,
      totalLiquido: arredondarMoeda(
        plantoes.reduce((total, plantao) => total + plantao.valorLiquido, 0),
      ),
      plantoes,
    });
  }
}
