import type { ExtratoFinanceiroItem } from '@quero-cuidar/shared';
import { describe, expect, it } from 'vitest';

import {
  calcularComparacaoMensal,
  gerarCsvFinanceiro,
  mesAnterior,
  mesAtualLocal,
} from './financeiro-format';

const item: ExtratoFinanceiroItem = {
  pagamentoId: 'a4b572c0-c5cd-4e6a-b89e-05b60601140c',
  plantaoId: 'd4858cf2-9620-43dd-b7d8-e5b572d353f0',
  inicio: '2026-07-15T12:00:00.000Z',
  metodo: 'PIX',
  statusPagamento: 'RECEIVED',
  statusPlantao: 'finalizado',
  valorBruto: 200,
  taxaPlataforma: 30,
  taxaSelo: 'sem_selo',
  taxaPercentual: 0.15,
  taxaPolitica: 'selo_versionada',
  valorLiquido: 170,
  repasseStatus: 'concluido',
  estornoStatus: 'nenhum',
  pagoEm: '2026-07-15T12:01:00.000Z',
  transferidoEm: '2026-07-17T12:00:00.000Z',
};

describe('formatacao financeira', () => {
  it('gera CSV compativel com planilhas em pt-BR', () => {
    const csv = gerarCsvFinanceiro([item]);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('"Valor bruto";"Taxa";"Valor liquido"');
    expect(csv).toContain('"200,00";"30,00";"170,00"');
  });

  it('calcula o mes na zona de Sao Paulo', () => {
    expect(mesAtualLocal(new Date('2026-08-01T01:00:00.000Z'))).toBe('2026-07');
  });

  it('calcula o mês anterior inclusive na virada do ano', () => {
    expect(mesAnterior('2026-07')).toBe('2026-06');
    expect(mesAnterior('2026-01')).toBe('2025-12');
  });

  it('calcula a variação e evita percentual sem base anterior', () => {
    expect(calcularComparacaoMensal(200, 150)).toEqual({ diferenca: 50, percentual: 33.3 });
    expect(calcularComparacaoMensal(200, 0)).toEqual({ diferenca: 200, percentual: null });
  });
});
