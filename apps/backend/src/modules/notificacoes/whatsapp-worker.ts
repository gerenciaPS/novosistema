import { env } from '../../config/env';
import { logger } from '../../config/logger';
import { supabaseAdmin } from '../../config/supabase';
import { MetaWhatsAppProvider, type WhatsAppProviderContract } from './whatsapp.provider';

interface WhatsAppQueueRow {
  id: string;
  telefone: string;
  template: string;
  parametros: Record<string, unknown> | null;
  tentativas: number;
}

export class WhatsAppWorker {
  private running = false;
  private timer: NodeJS.Timeout | null = null;

  constructor(private readonly provider: WhatsAppProviderContract) {}

  start() {
    if (this.timer) return;
    void this.processar();
    this.timer = setInterval(() => void this.processar(), 5_000);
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
      const { data, error } = await supabaseAdmin
        .from('notificacoes_whatsapp')
        .select('id,telefone,template,parametros,tentativas')
        .in('status', ['stub', 'pendente', 'falhou'])
        .lt('tentativas', 3)
        .lte('proxima_tentativa_em', new Date().toISOString())
        .order('criado_em', { ascending: true })
        .limit(20)
        .returns<WhatsAppQueueRow[]>();
      if (error) throw error;
      for (const item of data ?? []) await this.enviar(item);
    } catch (error) {
      logger.error(
        { error: error instanceof Error ? error.message : 'erro desconhecido' },
        'Falha ao processar fila WhatsApp',
      );
    } finally {
      this.running = false;
    }
  }

  private async enviar(item: WhatsAppQueueRow) {
    try {
      const result = await this.provider.enviarMensagem({
        telefone: item.telefone,
        template: item.template,
        parametros: Object.fromEntries(
          Object.entries(item.parametros ?? {})
            .filter((entry): entry is [string, string | number | boolean] =>
              ['string', 'number', 'boolean'].includes(typeof entry[1]),
            )
            .map(([key, value]) => [key, String(value)]),
        ),
      });
      await supabaseAdmin
        .from('notificacoes_whatsapp')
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
      await supabaseAdmin
        .from('notificacoes_whatsapp')
        .update({
          status: 'falhou',
          tentativas,
          proxima_tentativa_em: new Date(Date.now() + tentativas * 60_000).toISOString(),
          ultimo_erro: error instanceof Error ? error.message.slice(0, 240) : 'Falha WhatsApp',
        })
        .eq('id', item.id);
    }
  }
}

export function startWhatsAppWorker() {
  if (!env.WHATSAPP_ENABLED) return null;
  if (!env.WHATSAPP_ACCESS_TOKEN || !env.WHATSAPP_PHONE_NUMBER_ID || !env.WHATSAPP_GRAPH_VERSION)
    return null;
  const worker = new WhatsAppWorker(
    new MetaWhatsAppProvider({
      accessToken: env.WHATSAPP_ACCESS_TOKEN,
      phoneNumberId: env.WHATSAPP_PHONE_NUMBER_ID,
      graphVersion: env.WHATSAPP_GRAPH_VERSION,
      languageCode: env.WHATSAPP_TEMPLATE_LANGUAGE,
    }),
  );
  worker.start();
  logger.info('Worker WhatsApp oficial iniciado');
  return worker;
}
