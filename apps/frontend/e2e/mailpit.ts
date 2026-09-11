const mailpitUrl = process.env.E2E_MAILPIT_URL ?? 'http://127.0.0.1:54324';

interface MailSummary {
  ID: string;
  To: Array<{ Address: string }>;
}

interface MailDetail {
  HTML?: string;
  Text?: string;
}

export async function waitForMail(email: string, ignoredIds: string[] = []) {
  const deadline = Date.now() + 10_000;
  while (Date.now() < deadline) {
    const response = await fetch(`${mailpitUrl}/api/v1/messages?limit=50`);
    if (!response.ok) throw new Error(`Mailpit indisponivel: ${response.status}`);
    const body = (await response.json()) as { messages: MailSummary[] };
    const message = body.messages.find(
      (item) =>
        !ignoredIds.includes(item.ID) &&
        item.To.some((recipient) => recipient.Address.toLowerCase() === email.toLowerCase()),
    );
    if (message) return message;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`Email para ${email} nao chegou ao Mailpit.`);
}

export async function authLink(messageId: string, callbackPath: string) {
  const response = await fetch(`${mailpitUrl}/api/v1/message/${messageId}`);
  if (!response.ok) throw new Error(`Mensagem do Mailpit indisponivel: ${response.status}`);
  const message = (await response.json()) as MailDetail;
  const contents = `${message.HTML ?? ''}\n${message.Text ?? ''}`
    .replace(/&amp;/g, '&')
    .replace(/=3D/g, '=')
    .replace(/=\r?\n/g, '');
  const links = contents.match(/https?:\/\/[^\s"'<>]+/g) ?? [];
  const link = links.find((candidate) => candidate.includes(callbackPath));
  if (!link) throw new Error('Link de autenticacao nao encontrado no email local.');
  return link;
}
