export interface EmailMessage {
  destinatario: string;
  assunto: string;
  html: string;
  chaveIdempotencia: string;
}

export interface EmailProvider {
  enviar: (message: EmailMessage) => Promise<{ provedorId: string }>;
}

interface ResendEmailProviderOptions {
  apiKey: string;
  remetente: string;
  fetchFn?: typeof fetch;
  timeoutMs?: number;
}

export function escaparHtml(value: string) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

export function renderizarEmailPlantao(input: {
  titulo: string;
  mensagem: string;
  linkPlantao: string;
  rotuloLink?: string;
}) {
  return `<!doctype html>
<html lang="pt-BR">
  <body style="margin:0;background:#f6f7f8;font-family:Arial,sans-serif;color:#1f2933">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
      <tr><td align="center" style="padding:32px 16px">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:#ffffff;border-radius:12px;padding:32px">
          <tr><td>
            <p style="margin:0 0 20px;color:#146c5f;font-weight:700">Quero Cuidar</p>
            <h1 style="margin:0 0 16px;font-size:24px">${escaparHtml(input.titulo)}</h1>
            <p style="margin:0 0 24px;line-height:1.6">${escaparHtml(input.mensagem)}</p>
            <a href="${escaparHtml(input.linkPlantao)}" style="display:inline-block;background:#146c5f;color:#ffffff;text-decoration:none;padding:12px 18px;border-radius:8px">${escaparHtml(input.rotuloLink ?? 'Ver plantao')}</a>
            <p style="margin:28px 0 0;color:#667085;font-size:13px">Esta mensagem foi enviada por uma acao registrada na plataforma Quero Cuidar.</p>
          </td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>`;
}

export class ResendEmailProvider implements EmailProvider {
  private readonly fetchFn: typeof fetch;
  private readonly timeoutMs: number;

  constructor(private readonly options: ResendEmailProviderOptions) {
    this.fetchFn = options.fetchFn ?? fetch;
    this.timeoutMs = options.timeoutMs ?? 10_000;
  }

  async enviar(message: EmailMessage) {
    if (!this.options.apiKey) throw new Error('Chave do provedor de email nao configurada.');
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.options.apiKey}`,
          'Content-Type': 'application/json',
          'Idempotency-Key': message.chaveIdempotencia,
        },
        body: JSON.stringify({
          from: this.options.remetente,
          to: [message.destinatario],
          subject: message.assunto,
          html: message.html,
        }),
        signal: controller.signal,
      });
      if (!response.ok) {
        throw new Error(`Provedor de email respondeu com status ${response.status}.`);
      }
      const data = (await response.json()) as { id?: string };
      if (!data.id) throw new Error('Provedor de email nao retornou identificador.');
      return { provedorId: data.id };
    } finally {
      clearTimeout(timeout);
    }
  }
}
