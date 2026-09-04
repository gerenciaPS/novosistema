import { describe, expect, it } from 'vitest';

import { dataParam, intervaloCalendario, plantaoNoDia } from './calendario-date';

describe('datas do calendario', () => {
  it('consulta apenas o mês civil para manter o resumo financeiro mensal', () => {
    const intervalo = intervaloCalendario(new Date(2026, 6, 15), 'mes');
    expect(dataParam(intervalo.inicio)).toBe('2026-07-01');
    expect(dataParam(intervalo.fim)).toBe('2026-08-01');
  });

  it('mantem o plantao noturno somente no dia em que ele começa', () => {
    const plantao = {
      inicio: '2026-07-20T19:00:00-03:00',
      fim: '2026-07-21T07:00:00-03:00',
    } as Parameters<typeof plantaoNoDia>[0];
    expect(plantaoNoDia(plantao, new Date(2026, 6, 20))).toBe(true);
    expect(plantaoNoDia(plantao, new Date(2026, 6, 21))).toBe(false);
    expect(plantaoNoDia(plantao, new Date(2026, 6, 22))).toBe(false);
  });
});
