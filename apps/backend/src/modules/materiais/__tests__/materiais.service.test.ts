import { describe, expect, it } from 'vitest';

import { calcularEstoque } from '../materiais.service';

describe('calculo de estoque', () => {
  it('calcula consumo medio, saldo e alerta critico', () => {
    const resultado = calcularEstoque(
      10,
      [{ quantidade: 8, registradoEm: '2026-07-23T12:00:00.000Z' }],
      null,
      new Date('2026-07-27T12:00:00.000Z'),
    );
    expect(resultado).toMatchObject({
      quantidadeConsumida: 8,
      quantidadeRestante: 2,
      consumoMedioDiario: 2,
      diasRestantes: 1,
      alertas: ['estoque_critico'],
    });
  });

  it('alerta validade proxima mesmo sem consumo', () => {
    const resultado = calcularEstoque(20, [], '2026-08-10', new Date('2026-07-27T12:00:00.000Z'));
    expect(resultado.diasRestantes).toBeNull();
    expect(resultado.alertas).toEqual(['validade_proxima']);
  });
});
