export interface WhatsAppMessage {
  telefone: string;
  template: string;
  parametros: Record<string, string>;
}

export interface WhatsAppProviderContract {
  enviarMensagem: (message: WhatsAppMessage) => Promise<{ provedorId: string }>;
}

interface MetaWhatsAppProviderOptions {
  accessToken: string;
  phoneNumberId: string;
  graphVersion: string;
  languageCode: string;
  fetchFn?: typeof fetch;
  timeoutMs?: number;
}

export class MetaWhatsAppProvider implements WhatsAppProviderContract {
  private readonly fetchFn: typeof fetch;
  private readonly timeoutMs: number;

  constructor(private readonly options: MetaWhatsAppProviderOptions) {
    this.fetchFn = options.fetchFn ?? fetch;
    this.timeoutMs = options.timeoutMs ?? 10_000;
  }

  async enviarMensagem(message: WhatsAppMessage) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const parameters = Object.entries(message.parametros)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([, text]) => ({ type: 'text', text: text.slice(0, 1024) }));
      const response = await this.fetchFn(
        `https://graph.facebook.com/${encodeURIComponent(this.options.graphVersion)}/` +
          `${encodeURIComponent(this.options.phoneNumberId)}/messages`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${this.options.accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            recipient_type: 'individual',
            to: message.telefone.replace(/\D/g, ''),
            type: 'template',
            template: {
              name: message.template,
              language: { code: this.options.languageCode },
              ...(parameters.length ? { components: [{ type: 'body', parameters }] } : {}),
            },
          }),
          signal: controller.signal,
        },
      );
      if (!response.ok) throw new Error(`Meta WhatsApp respondeu com status ${response.status}.`);
      const data = (await response.json()) as { messages?: Array<{ id?: string }> };
      const provedorId = data.messages?.[0]?.id;
      if (!provedorId) throw new Error('Meta WhatsApp nao retornou identificador da mensagem.');
      return { provedorId };
    } finally {
      clearTimeout(timeout);
    }
  }
}
