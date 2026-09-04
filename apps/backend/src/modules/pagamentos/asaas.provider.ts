export interface CriarClienteAsaasInput {
  name: string;
  cpfCnpj: string;
  email: string;
  mobilePhone: string;
  address: string;
  addressNumber: string;
  complement?: string;
  province: string;
  postalCode: string;
  externalReference: string;
}

export interface CriarCobrancaAsaasInput {
  customer: string;
  billingType: 'PIX' | 'BOLETO' | 'CREDIT_CARD';
  value: number;
  dueDate: string;
  description: string;
  externalReference: string;
}

export interface AsaasCobranca {
  id: string;
  status: string;
  invoiceUrl?: string;
  bankSlipUrl?: string;
}

export interface AsaasTransferencia {
  id: string;
  status: 'PENDING' | 'DONE' | 'CANCELLED' | string;
}

export interface AsaasProviderContract {
  buscarClientePorReferencia: (reference: string) => Promise<{ id: string } | null>;
  criarCliente: (input: CriarClienteAsaasInput) => Promise<{ id: string }>;
  buscarCobrancaPorReferencia: (reference: string) => Promise<AsaasCobranca | null>;
  criarCobranca: (input: CriarCobrancaAsaasInput) => Promise<AsaasCobranca>;
  obterPixQrCode: (
    cobrancaId: string,
  ) => Promise<{ encodedImage: string; payload: string; expirationDate?: string }>;
  cancelarCobranca: (cobrancaId: string) => Promise<void>;
  estornarCobranca: (cobrancaId: string, description: string) => Promise<void>;
  transferirParaWallet: (input: {
    walletId: string;
    value: number;
    externalReference: string;
  }) => Promise<AsaasTransferencia>;
  buscarTransferenciaPorReferencia: (
    externalReference: string,
  ) => Promise<AsaasTransferencia | null>;
}

interface AsaasProviderOptions {
  apiKey: string;
  baseUrl: string;
  fetchFn?: typeof fetch;
  timeoutMs?: number;
  retryDelaysMs?: number[];
}

interface AsaasListResponse<T> {
  data?: T[];
}

export class AsaasProvider implements AsaasProviderContract {
  private readonly fetchFn: typeof fetch;
  private readonly timeoutMs: number;
  private readonly retryDelaysMs: number[];

  constructor(private readonly options: AsaasProviderOptions) {
    this.fetchFn = options.fetchFn ?? fetch;
    this.timeoutMs = options.timeoutMs ?? 10_000;
    this.retryDelaysMs = options.retryDelaysMs ?? [2_000, 5_000];
  }

  private async request<T>(path: string, init: RequestInit = {}, attempt = 0): Promise<T> {
    if (!this.options.apiKey) throw new Error('Chave da integracao Asaas nao configurada.');
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(`${this.options.baseUrl.replace(/\/$/, '')}${path}`, {
        ...init,
        headers: {
          accept: 'application/json',
          access_token: this.options.apiKey,
          'User-Agent': 'Quero-Cuidar/0.1 pagamentos',
          ...(init.body ? { 'content-type': 'application/json' } : {}),
          ...init.headers,
        },
        signal: controller.signal,
      });
      if (response.ok) {
        if (response.status === 204) return undefined as T;
        return (await response.json()) as T;
      }
      const safeToRetry = !init.method || init.method === 'GET';
      if (
        safeToRetry &&
        (response.status === 429 || response.status >= 500) &&
        attempt < this.retryDelaysMs.length
      ) {
        await new Promise((resolve) => setTimeout(resolve, this.retryDelaysMs[attempt]));
        return this.request<T>(path, init, attempt + 1);
      }
      throw new Error(`Asaas respondeu com status ${response.status}.`);
    } finally {
      clearTimeout(timeout);
    }
  }

  async buscarClientePorReferencia(reference: string) {
    const params = new URLSearchParams({ externalReference: reference, limit: '1' });
    const result = await this.request<AsaasListResponse<{ id: string }>>(`/customers?${params}`);
    return result.data?.[0] ?? null;
  }

  async criarCliente(input: CriarClienteAsaasInput) {
    return this.request<{ id: string }>('/customers', {
      method: 'POST',
      body: JSON.stringify({ ...input, notificationDisabled: true }),
    });
  }

  async buscarCobrancaPorReferencia(reference: string) {
    const params = new URLSearchParams({ externalReference: reference, limit: '1' });
    const result = await this.request<AsaasListResponse<AsaasCobranca>>(`/payments?${params}`);
    return result.data?.[0] ?? null;
  }

  async criarCobranca(input: CriarCobrancaAsaasInput) {
    return this.request<AsaasCobranca>('/payments', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  async obterPixQrCode(cobrancaId: string) {
    return this.request<{ encodedImage: string; payload: string; expirationDate?: string }>(
      `/payments/${encodeURIComponent(cobrancaId)}/pixQrCode`,
    );
  }

  async cancelarCobranca(cobrancaId: string) {
    await this.request(`/payments/${encodeURIComponent(cobrancaId)}`, { method: 'DELETE' });
  }

  async estornarCobranca(cobrancaId: string, description: string) {
    await this.request(`/payments/${encodeURIComponent(cobrancaId)}/refund`, {
      method: 'POST',
      body: JSON.stringify({ description }),
    });
  }

  async transferirParaWallet(input: {
    walletId: string;
    value: number;
    externalReference: string;
  }) {
    return this.request<AsaasTransferencia>('/transfers/', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  async buscarTransferenciaPorReferencia(externalReference: string) {
    const today = new Date().toISOString().slice(0, 10);
    const yesterday = new Date(Date.now() - 24 * 60 * 60_000).toISOString().slice(0, 10);
    const params = new URLSearchParams({
      'dateCreated[ge]': yesterday,
      'dateCreated[le]': today,
      limit: '100',
    });
    const result = await this.request<
      AsaasListResponse<AsaasTransferencia & { externalReference?: string | null }>
    >(`/transfers?${params}`);
    return result.data?.find((item) => item.externalReference === externalReference) ?? null;
  }
}
