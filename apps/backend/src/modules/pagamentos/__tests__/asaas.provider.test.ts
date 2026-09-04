import { describe, expect, it, vi } from 'vitest';

import { AsaasProvider } from '../asaas.provider';

function response(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

describe('AsaasProvider', () => {
  it('cria cobranca sem split para respeitar as 24h de contestacao', async () => {
    const fetchFn = vi.fn(async (_input: string | URL | Request, _init?: RequestInit) =>
      response({ id: 'pay_123', status: 'PENDING' }),
    );
    const provider = new AsaasProvider({
      apiKey: 'sandbox-key',
      baseUrl: 'https://api-sandbox.asaas.com/v3',
      fetchFn: fetchFn as typeof fetch,
      retryDelaysMs: [],
    });

    await provider.criarCobranca({
      customer: 'cus_123',
      billingType: 'PIX',
      value: 200,
      dueDate: '2026-07-27',
      description: 'Plantao Quero Cuidar',
      externalReference: 'plantao-123',
    });

    const call = fetchFn.mock.calls[0];
    expect(call).toBeDefined();
    const [url, init] = call!;
    expect(url).toBe('https://api-sandbox.asaas.com/v3/payments');
    expect(init?.headers).toMatchObject({ access_token: 'sandbox-key' });
    expect(JSON.parse(String(init?.body))).not.toHaveProperty('split');
  });

  it('recupera QR Code Pix por endpoint separado', async () => {
    const fetchFn = vi.fn(async (_input: string | URL | Request, _init?: RequestInit) =>
      response({ encodedImage: 'base64', payload: 'pix-copy' }),
    );
    const provider = new AsaasProvider({
      apiKey: 'sandbox-key',
      baseUrl: 'https://api-sandbox.asaas.com/v3',
      fetchFn: fetchFn as typeof fetch,
      retryDelaysMs: [],
    });

    const pix = await provider.obterPixQrCode('pay_123');
    expect(pix.payload).toBe('pix-copy');
    expect(fetchFn.mock.calls[0]?.[0]).toContain('/payments/pay_123/pixQrCode');
  });

  it('usa referencia interna na transferencia tardia para a Wallet', async () => {
    const fetchFn = vi.fn(async (_input: string | URL | Request, _init?: RequestInit) =>
      response({ id: 'tra_123', status: 'DONE' }),
    );
    const provider = new AsaasProvider({
      apiKey: 'sandbox-key',
      baseUrl: 'https://api-sandbox.asaas.com/v3',
      fetchFn: fetchFn as typeof fetch,
      retryDelaysMs: [],
    });

    await provider.transferirParaWallet({
      walletId: 'wallet_123',
      value: 170,
      externalReference: 'pagamento:123',
    });
    expect(JSON.parse(String(fetchFn.mock.calls[0]?.[1]?.body))).toEqual({
      walletId: 'wallet_123',
      value: 170,
      externalReference: 'pagamento:123',
    });
  });

  it('reconcilia transferencia também quando a tentativa ocorreu no dia anterior', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-07-27T12:00:00.000Z'));
    const fetchFn = vi.fn(async (_input: string | URL | Request, _init?: RequestInit) =>
      response({
        data: [{ id: 'tra_123', status: 'DONE', externalReference: 'pagamento:123' }],
      }),
    );
    const provider = new AsaasProvider({
      apiKey: 'sandbox-key',
      baseUrl: 'https://api-sandbox.asaas.com/v3',
      fetchFn: fetchFn as typeof fetch,
      retryDelaysMs: [],
    });

    await expect(provider.buscarTransferenciaPorReferencia('pagamento:123')).resolves.toMatchObject(
      {
        id: 'tra_123',
      },
    );
    const url = String(fetchFn.mock.calls[0]?.[0]);
    expect(url).toContain('dateCreated%5Bge%5D=2026-07-26');
    expect(url).toContain('dateCreated%5Ble%5D=2026-07-27');
    vi.useRealTimers();
  });
});
