import { describe, expect, it } from 'vitest';

import { FinanceiroQuerySchema, ResumoFinanceiroProfissionalSchema } from './financeiro';

describe('contratos financeiros', () => {
  it('aceita somente meses no formato AAAA-MM', () => {
    expect(FinanceiroQuerySchema.parse({ mes: '2026-07' })).toEqual({ mes: '2026-07' });
    expect(() => FinanceiroQuerySchema.parse({ mes: '2026-13' })).toThrow();
    expect(() => FinanceiroQuerySchema.parse({ mes: '07/2026' })).toThrow();
  });

  it('rejeita totais financeiros negativos', () => {
    expect(() =>
      ResumoFinanceiroProfissionalSchema.parse({
        mes: '2026-07',
        totalBruto: 200,
        totalTaxa: 30,
        totalLiquido: 170,
        totalTransferido: 200,
        totalAReceber: -30,
        quantidadePagos: 1,
        quantidadeTransferidos: 1,
      }),
    ).toThrow();
  });
});
