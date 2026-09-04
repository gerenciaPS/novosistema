import { describe, expect, it, vi } from 'vitest';

import { renderizarEmailPlantao, ResendEmailProvider } from '../email.provider';

describe('ResendEmailProvider', () => {
  it('envia com timeout e chave idempotente sem expor conteudo no retorno', async () => {
    const fetchFn = vi.fn(
      async () =>
        new Response(JSON.stringify({ id: 'email-provider-id' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
    );
    const provider = new ResendEmailProvider({
      apiKey: 'test-api-key',
      remetente: 'Quero Cuidar <teste@example.com>',
      fetchFn: fetchFn as unknown as typeof fetch,
    });

    await expect(
      provider.enviar({
        destinatario: 'destino@example.com',
        assunto: 'Convite recebido',
        html: '<p>Mensagem</p>',
        chaveIdempotencia: 'notificacao-123',
      }),
    ).resolves.toEqual({ provedorId: 'email-provider-id' });

    expect(fetchFn).toHaveBeenCalledWith(
      'https://api.resend.com/emails',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ 'Idempotency-Key': 'notificacao-123' }),
        signal: expect.any(AbortSignal),
      }),
    );
  });

  it('escapa conteudo dinamico no template html', () => {
    const html = renderizarEmailPlantao({
      titulo: '<Convite>',
      mensagem: 'Familia & profissional',
      linkPlantao: 'https://example.com/plantoes/1?origem=email&tipo=convite',
      rotuloLink: '<Abrir>',
    });

    expect(html).toContain('&lt;Convite&gt;');
    expect(html).toContain('Familia &amp; profissional');
    expect(html).not.toContain('<Convite>');
    expect(html).toContain('&lt;Abrir&gt;');
  });

  it('recusa envio sem chave configurada', async () => {
    const provider = new ResendEmailProvider({ apiKey: '', remetente: 'teste@example.com' });

    await expect(
      provider.enviar({
        destinatario: 'destino@example.com',
        assunto: 'Assunto',
        html: '<p>Mensagem</p>',
        chaveIdempotencia: 'notificacao-123',
      }),
    ).rejects.toThrow('Chave do provedor de email nao configurada.');
  });
});
