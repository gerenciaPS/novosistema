import { describe, expect, it } from 'vitest';

import {
  AtivarEscalaAssistenciaBodySchema,
  CalendarioQuerySchema,
  CriarEscalaAssistenciaBodySchema,
} from './calendario';

describe('schemas do calendario', () => {
  it('aceita intervalo e visao validos', () => {
    expect(
      CalendarioQuerySchema.parse({
        inicio: '2026-07-01T00:00:00-03:00',
        fim: '2026-08-01T00:00:00-03:00',
        visao: 'mes',
      }),
    ).toMatchObject({ visao: 'mes' });
  });

  it('rejeita intervalo invertido ou maior que 370 dias', () => {
    expect(() =>
      CalendarioQuerySchema.parse({
        inicio: '2026-08-01T00:00:00-03:00',
        fim: '2026-07-01T00:00:00-03:00',
      }),
    ).toThrow();
    expect(() =>
      CalendarioQuerySchema.parse({
        inicio: '2026-01-01T00:00:00-03:00',
        fim: '2027-02-01T00:00:00-03:00',
      }),
    ).toThrow();
  });

  it('valida escala customizada e exige ao menos um dia da semana', () => {
    expect(() =>
      CriarEscalaAssistenciaBodySchema.parse({
        tipo: 'customizada',
        dataInicio: '2026-08-01',
        diasSemana: [],
      }),
    ).toThrow();
    expect(
      CriarEscalaAssistenciaBodySchema.parse({
        tipo: 'customizada',
        dataInicio: '2026-08-01',
        dataFim: '2026-08-31',
        diasSemana: [1, 3, 5],
        horarioInicio: '08:00',
        horarioFim: '16:00',
      }),
    ).toMatchObject({ diasSemana: [1, 3, 5], intervaloSemanas: 1 });
  });

  it('valida a data escolhida para ativar uma escala encerrada', () => {
    expect(AtivarEscalaAssistenciaBodySchema.parse({ dataInicio: '2026-11-16' })).toEqual({
      dataInicio: '2026-11-16',
    });
    expect(() => AtivarEscalaAssistenciaBodySchema.parse({ dataInicio: '16/11/2026' })).toThrow();
  });
});
