import type { Usuario } from '@quero-cuidar/shared';
import { describe, expect, it, vi } from 'vitest';

import { FinanceiroService, intervaloDoMes } from '../financeiro.service';
import type { FinanceiroRepository, MovimentoFinanceiro } from '../financeiro.types';

const familia: Usuario = {
  id: 'd7d7308f-29b6-4c7a-8f76-60f63f17dc71',
  email: 'familia@example.com',
  tipo: 'familia',
  perfilCompleto: true,
  emailVerificado: true,
  mfaAtivo: false,
};

const profissional: Usuario = {
  ...familia,
  id: 'e8e8409f-39c7-5d8b-9f87-71f74f28ed82',
  email: 'profissional@example.com',
  tipo: 'cuidador',
};

function movimento(
  statusPagamento: MovimentoFinanceiro['statusPagamento'],
  repasseStatus: MovimentoFinanceiro['repasseStatus'] = 'pendente',
): MovimentoFinanceiro {
  return {
    pagamentoId: crypto.randomUUID(),
    plantaoId: crypto.randomUUID(),
    inicio: '2026-07-15T12:00:00.000Z',
    metodo: 'PIX',
    statusPagamento,
    statusPlantao: 'finalizado',
    valorBruto: 200,
    taxaPlataforma: 30,
    taxaSelo: 'sem_selo',
    taxaPercentual: 0.15,
    taxaPolitica: 'selo_versionada',
    valorLiquido: 170,
    repasseStatus,
    estornoStatus: statusPagamento === 'REFUNDED' ? 'concluido' : 'nenhum',
    pagoEm: statusPagamento === 'PENDING' ? null : '2026-07-15T12:01:00.000Z',
    transferidoEm: repasseStatus === 'concluido' ? '2026-07-17T12:00:00.000Z' : null,
  };
}

function repository(movimentos: MovimentoFinanceiro[]): FinanceiroRepository {
  return {
    listarPagamentosFamilia: vi.fn(async () => movimentos),
    listarPagamentosProfissional: vi.fn(async () => movimentos),
    listarProjecaoProfissional: vi.fn(async () => [
      {
        plantaoId: 'd4858cf2-9620-43dd-b7d8-e5b572d353f0',
        inicio: '2026-07-28T15:00:00.000Z',
        valorLiquido: 170,
        status: 'agendado' as const,
      },
    ]),
  };
}

describe('FinanceiroService', () => {
  it('separa pagamentos, estornos e pendencias da familia', async () => {
    const service = new FinanceiroService(() =>
      repository([movimento('RECEIVED'), movimento('REFUNDED'), movimento('PENDING')]),
    );
    await expect(service.resumoFamilia(familia, 'token', '2026-07')).resolves.toEqual({
      mes: '2026-07',
      totalPago: 200,
      totalEstornado: 200,
      totalPendente: 200,
      quantidadePagos: 1,
      quantidadeEstornos: 1,
      quantidadePendentes: 1,
    });
  });

  it('calcula bruto, taxa, liquido, transferido e a receber do profissional', async () => {
    const service = new FinanceiroService(() =>
      repository([movimento('CONFIRMED', 'concluido'), movimento('RECEIVED')]),
    );
    await expect(service.resumoProfissional(profissional, 'token', '2026-07')).resolves.toEqual({
      mes: '2026-07',
      totalBruto: 400,
      totalTaxa: 60,
      totalLiquido: 340,
      totalTransferido: 170,
      totalAReceber: 170,
      quantidadePagos: 2,
      quantidadeTransferidos: 1,
    });
  });

  it('projeta os proximos sete dias e trata a virada do ano no extrato', async () => {
    const service = new FinanceiroService(() => repository([]));
    expect(intervaloDoMes('2026-12')).toEqual({
      inicio: '2026-12-01T00:00:00-03:00',
      fim: '2027-01-01T00:00:00-03:00',
    });
    await expect(
      service.projecaoSemanal(profissional, 'token', new Date('2026-07-27T12:00:00.000Z')),
    ).resolves.toMatchObject({ quantidade: 1, totalLiquido: 170 });
  });

  it('nao permite que um profissional consulte o painel da familia', async () => {
    const service = new FinanceiroService(() => repository([]));
    await expect(service.resumoFamilia(profissional, 'token', '2026-07')).rejects.toMatchObject({
      statusCode: 403,
    });
  });

  it('nao trata assistente como plantonista no painel financeiro', async () => {
    const service = new FinanceiroService(() => repository([]));
    await expect(
      service.resumoProfissional({ ...profissional, tipo: 'assistente' }, 'token', '2026-07'),
    ).rejects.toMatchObject({ statusCode: 403 });
  });
});
