import { describe, expect, it, vi } from 'vitest';

import { MetaWhatsAppProvider } from '../whatsapp.provider';

describe('MetaWhatsAppProvider', () => {
  it('envia template oficial sem dados de cartao ou prontuario', async () => {
    const fetchFn = vi.fn(
      async () =>
        new Response(JSON.stringify({ messages: [{ id: 'wamid.123' }] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
    );
    const provider = new MetaWhatsAppProvider({
      accessToken: 'token-meta',
      phoneNumberId: 'phone-123',
      graphVersion: 'v25.0',
      languageCode: 'pt_BR',
      fetchFn: fetchFn as unknown as typeof fetch,
    });
    await expect(
      provider.enviarMensagem({
        telefone: '+55 (31) 99999-9999',
        template: 'plantao_urgente',
        parametros: { plantaoId: 'plantao-123' },
      }),
    ).resolves.toEqual({ provedorId: 'wamid.123' });
    expect(fetchFn).toHaveBeenCalledWith(
      'https://graph.facebook.com/v25.0/phone-123/messages',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ Authorization: 'Bearer token-meta' }),
        body: expect.stringContaining('"to":"5531999999999"'),
      }),
    );
  });

  it('propaga falha segura do provedor', async () => {
    const provider = new MetaWhatsAppProvider({
      accessToken: 'token-meta',
      phoneNumberId: 'phone-123',
      graphVersion: 'v25.0',
      languageCode: 'pt_BR',
      fetchFn: vi.fn(async () => new Response('{}', { status: 401 })) as unknown as typeof fetch,
    });
    await expect(
      provider.enviarMensagem({ telefone: '5531999999999', template: 'alerta', parametros: {} }),
    ).rejects.toThrow('status 401');
  });
});
