import { env } from '../../config/env';
import { logger } from '../../config/logger';
import { supabaseAdmin } from '../../config/supabase';
import { renderizarEmailPlantao, ResendEmailProvider, type EmailProvider } from './email.provider';

interface EmailQueueRow {
  id: string;
  notificacao_id: string;
  plantao_id: string | null;
  destinatario: string;
  assunto: string;
  mensagem: string;
  status: 'pendente' | 'processando' | 'enviado' | 'falhou';
  tentativas: number;
}

const INTERVALO_WORKER_MS = 5_000;
const LIMITE_EMAILS_POR_MINUTO = 3;

export class EmailWorker {
  private running = false;
  private timer: NodeJS.Timeout | null = null;

  constructor(private readonly provider: EmailProvider) {}

  start() {
    if (this.timer) return;
    void this.processar();
    this.timer = setInterval(() => void this.processar(), INTERVALO_WORKER_MS);
    this.timer.unref();
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  async processar() {
    if (this.running) return;
    this.running = true;
    try {
      const now = new Date().toISOString();
      const { data, error } = await supabaseAdmin
        .from('notificacoes_email')
        .select('id,notificacao_id,plantao_id,destinatario,assunto,mensagem,status,tentativas')
        .in('status', ['pendente', 'falhou'])
        .lt('tentativas', 3)
        .lte('proxima_tentativa_em', now)
        .order('criado_em', { ascending: true })
        .limit(20)
        .returns<EmailQueueRow[]>();
      if (error) {
        logger.error({ code: error.code }, 'Falha ao consultar fila de emails');
        return;
      }
      for (const item of data ?? []) await this.processarItem(item);
    } finally {
      this.running = false;
    }
  }

  private async processarItem(item: EmailQueueRow) {
    const oneMinuteAgo = new Date(Date.now() - 60_000).toISOString();
    const { count, error: countError } = await supabaseAdmin
      .from('notificacoes_email')
      .select('id', { count: 'exact', head: true })
      .eq('destinatario', item.destinatario)
      .eq('status', 'enviado')
      .gte('enviado_em', oneMinuteAgo);
    if (countError) return;
    if ((count ?? 0) >= LIMITE_EMAILS_POR_MINUTO) {
      await supabaseAdmin
        .from('notificacoes_email')
        .update({ proxima_tentativa_em: new Date(Date.now() + 60_000).toISOString() })
        .eq('id', item.id);
      return;
    }

    const { data: acquired, error: acquireError } = await supabaseAdmin
      .from('notificacoes_email')
      .update({ status: 'processando' })
      .eq('id', item.id)
      .eq('status', item.status)
      .select('id')
      .maybeSingle<{ id: string }>();
    if (acquireError || !acquired) return;

    try {
      const linkPlantao = item.plantao_id
        ? `${env.FRONTEND_URL}/plantoes/${item.plantao_id}`
        : env.FRONTEND_URL;
      const result = await this.provider.enviar({
        destinatario: item.destinatario,
        assunto: item.assunto,
        html: renderizarEmailPlantao({
          titulo: item.assunto,
          mensagem: item.mensagem,
          linkPlantao,
          rotuloLink: item.plantao_id ? 'Ver plantao' : 'Abrir Quero Cuidar',
        }),
        chaveIdempotencia: `notificacao-${item.notificacao_id}`,
      });
      await supabaseAdmin
        .from('notificacoes_email')
        .update({
          status: 'enviado',
          tentativas: item.tentativas + 1,
          enviado_em: new Date().toISOString(),
          provedor_id: result.provedorId,
          ultimo_erro: null,
        })
        .eq('id', item.id);
    } catch (error) {
      const tentativas = item.tentativas + 1;
      const message = error instanceof Error ? error.message.slice(0, 240) : 'Falha desconhecida';
      await supabaseAdmin
        .from('notificacoes_email')
        .update({
          status: 'falhou',
          tentativas,
          proxima_tentativa_em: new Date(Date.now() + tentativas * 60_000).toISOString(),
          ultimo_erro: message,
        })
        .eq('id', item.id);
      logger.warn({ queueItemId: item.id, tentativas }, 'Falha ao enviar email de notificacao');
    }
  }
}

export function startEmailWorker() {
  if (!env.EMAIL_ENABLED) {
    logger.info('Envio de email desabilitado por feature flag');
    return null;
  }
  const worker = new EmailWorker(
    new ResendEmailProvider({ apiKey: env.RESEND_API_KEY ?? '', remetente: env.EMAIL_FROM }),
  );
  worker.start();
  logger.info('Worker de emails iniciado');
  return worker;
}
