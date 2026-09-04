import { describe, expect, it } from 'vitest';

import {
  AsaasWebhookSchema,
  CriarCobrancaBodySchema,
  PagamentoSchema,
  PoliticaTaxaPlataformaSchema,
  SeloTaxaPlataformaSchema,
} from './pagamento';

describe('contratos de pagamento', () => {
  it('aceita os tres metodos de cobranca do MVP', () => {
    for (const metodo of ['PIX', 'BOLETO', 'CREDIT_CARD']) {
      expect(
        CriarCobrancaBodySchema.parse({
          plantaoId: 'd4858cf2-9620-43dd-b7d8-e5b572d353f0',
          metodo,
        }).metodo,
      ).toBe(metodo);
    }
  });

  it('aceita campos futuros no webhook sem afrouxar os campos essenciais', () => {
    const webhook = AsaasWebhookSchema.parse({
      id: 'evt_123',
      event: 'PAYMENT_RECEIVED',
      payment: { id: 'pay_123', externalReference: 'plantao-123', novoCampo: true },
      campoAdicionadoPeloAsaas: 'preservado',
    });
    expect(webhook.event).toBe('PAYMENT_RECEIVED');
  });

  it('rejeita pagamento sem identificador UUID interno', () => {
    expect(() => PagamentoSchema.parse({ id: 'invalido', plantaoId: 'invalido' })).toThrow();
  });

  it('valida o snapshot da politica versionada por selo', () => {
    expect(SeloTaxaPlataformaSchema.parse('ouro')).toBe('ouro');
    expect(PoliticaTaxaPlataformaSchema.parse('selo_versionada')).toBe('selo_versionada');
    expect(() => SeloTaxaPlataformaSchema.parse('diamante')).toThrow();
  });
});
