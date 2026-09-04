import { describe, expect, it } from 'vitest';

import { horasAte, mapearStatusEventoAsaas } from '../pagamentos.service';

describe('regras de pagamento', () => {
  it('mapeia eventos financeiros sem aceitar status desconhecido', () => {
    expect(mapearStatusEventoAsaas('PAYMENT_RECEIVED')).toBe('RECEIVED');
    expect(mapearStatusEventoAsaas('PAYMENT_CONFIRMED')).toBe('CONFIRMED');
    expect(mapearStatusEventoAsaas('PAYMENT_REFUNDED')).toBe('REFUNDED');
    expect(mapearStatusEventoAsaas('PAYMENT_CHARGEBACK_REQUESTED')).toBe('CHARGEBACK');
    expect(mapearStatusEventoAsaas('NEW_EVENT_FROM_FUTURE')).toBeNull();
  });

  it('calcula a antecedencia para decidir estorno automatico', () => {
    const now = new Date('2026-07-27T12:00:00.000Z');
    expect(horasAte('2026-07-29T12:00:00.000Z', now)).toBe(48);
    expect(horasAte('2026-07-28T00:00:00.000Z', now)).toBe(12);
  });
});
