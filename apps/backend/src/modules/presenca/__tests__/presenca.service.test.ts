import { describe, expect, it } from 'vitest';

import { avaliarJanelaPresenca, calcularDistanciaMetros } from '../presenca.service';

describe('regras de presenca', () => {
  it('calcula distancia Haversine em metros', () => {
    const distancia = calcularDistanciaMetros(-23.55052, -46.633308, -23.55002, -46.633308);
    expect(distancia).toBeGreaterThan(55);
    expect(distancia).toBeLessThan(57);
  });

  it('aceita check-in desde 15 minutos antes ate 30 minutos depois', () => {
    const inicio = '2026-07-21T12:00:00.000Z';
    const fim = '2026-07-21T20:00:00.000Z';

    expect(
      avaliarJanelaPresenca('checkin', inicio, fim, new Date('2026-07-21T11:45:00.000Z'))
        .dentroDaJanela,
    ).toBe(true);
    expect(
      avaliarJanelaPresenca('checkin', inicio, fim, new Date('2026-07-21T12:30:00.000Z'))
        .dentroDaJanela,
    ).toBe(true);
    expect(
      avaliarJanelaPresenca('checkin', inicio, fim, new Date('2026-07-21T11:44:59.000Z'))
        .dentroDaJanela,
    ).toBe(false);
    expect(
      avaliarJanelaPresenca('checkin', inicio, fim, new Date('2026-07-21T12:30:01.000Z'))
        .dentroDaJanela,
    ).toBe(false);
  });

  it('usa o fim do plantao como referencia do check-out', () => {
    const inicio = '2026-07-21T12:00:00.000Z';
    const fim = '2026-07-21T20:00:00.000Z';

    expect(
      avaliarJanelaPresenca('checkout', inicio, fim, new Date('2026-07-21T19:45:00.000Z'))
        .dentroDaJanela,
    ).toBe(true);
    expect(
      avaliarJanelaPresenca('checkout', inicio, fim, new Date('2026-07-21T20:30:01.000Z'))
        .dentroDaJanela,
    ).toBe(false);
  });
});
