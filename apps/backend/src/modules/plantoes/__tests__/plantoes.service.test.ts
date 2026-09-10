import { describe, expect, it } from 'vitest';

import {
  calcularDuracaoHoras,
  calcularPisoNegociacao,
  calcularValoresPlantao,
  atingiuLimiteNegociacao,
  exigeAlertaTrabalhista,
  rpcError,
} from '../plantoes.service';

describe('regras de plantao', () => {
  it('calcula duracao em horas', () => {
    expect(calcularDuracaoHoras('2026-07-20T08:00:00-03:00', '2026-07-20T20:30:00-03:00')).toBe(
      12.5,
    );
  });

  it('calcula valores com percentual versionado', () => {
    expect(calcularValoresPlantao(1000, 0.12)).toEqual({
      valorBruto: 1000,
      taxaPlataforma: 120,
      valorLiquido: 880,
    });
  });

  it('exige alerta trabalhista acima de 12 horas', () => {
    expect(exigeAlertaTrabalhista('2026-07-20T08:00:00-03:00', '2026-07-20T20:00:00-03:00')).toBe(
      false,
    );
    expect(exigeAlertaTrabalhista('2026-07-20T08:00:00-03:00', '2026-07-20T20:01:00-03:00')).toBe(
      true,
    );
  });

  it('aplica piso de 70% e encerra na terceira rodada', () => {
    expect(calcularPisoNegociacao(600)).toBe(420);
    expect(atingiuLimiteNegociacao(2)).toBe(false);
    expect(atingiuLimiteNegociacao(3)).toBe(true);
  });

  it('retorna conflito especifico ao repetir interesse no mesmo plantao', () => {
    expect(
      rpcError({
        code: '23505',
        message:
          'duplicate key value violates unique constraint interesses_plantao_plantao_id_profissional_id_key',
      }),
    ).toEqual(
      expect.objectContaining({
        code: 'INTERESSE_PLANTAO_JA_MANIFESTADO',
        statusCode: 409,
        message: 'Voce ja manifestou interesse neste plantao.',
      }),
    );
  });
});
