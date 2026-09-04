import webpush from 'web-push';

import { env } from '../../config/env';
import { logger } from '../../config/logger';
import { supabaseAdmin } from '../../config/supabase';

interface PushQueueRow {
  id: string;
  assinatura_id: string;
  tentativas: number;
  notificacoes: { titulo: string; mensagem: string; plantao_id: string | null } | null;
  assinaturas_web_push: { endpoint: string; p256dh: string; auth: string } | null;
}

export class PushWorker {
  private running = false;
  private timer: NodeJS.Timeout | null = null;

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
        .from('notificacoes_push')
        .select(
          'id,assinatura_id,tentativas,notificacoes(titulo,mensagem,plantao_id),' +
            'assinaturas_web_push(endpoint,p256dh,auth)',
        )
        .in('status', ['pendente', 'falhou'])
        .lt('tentativas', 3)
        .lte('proxima_tentativa_em', new Date().toISOString())
        .limit(20)
        .returns<PushQueueRow[]>();
      if (error) throw error;
      for (const item of data ?? []) await this.enviar(item);
    } catch (error) {
      logger.error(
        { error: error instanceof Error ? error.message : 'erro desconhecido' },
        'Falha ao processar fila Web Push',
      );
    } finally {
      this.running = false;
    }
  }

  private async enviar(item: PushQueueRow) {
    if (!item.notificacoes || !item.assinaturas_web_push) return;
    try {
      await webpush.sendNotification(
        {
          endpoint: item.assinaturas_web_push.endpoint,
          keys: {
            p256dh: item.assinaturas_web_push.p256dh,
            auth: item.assinaturas_web_push.auth,
          },
        },
        JSON.stringify({
          title: item.notificacoes.titulo,
          body: item.notificacoes.mensagem,
          url: item.notificacoes.plantao_id
            ? `/plantoes/${item.notificacoes.plantao_id}`
            : '/notificacoes',
        }),
      );
      await supabaseAdmin
        .from('notificacoes_push')
        .update({
          status: 'enviado',
          tentativas: item.tentativas + 1,
          enviado_em: new Date().toISOString(),
          ultimo_erro: null,
        })
        .eq('id', item.id);
    } catch (error) {
      const statusCode =
        typeof error === 'object' && error && 'statusCode' in error
          ? Number(error.statusCode)
          : undefined;
      if (statusCode === 404 || statusCode === 410)
        await supabaseAdmin.from('assinaturas_web_push').delete().eq('id', item.assinatura_id);
      else {
        const tentativas = item.tentativas + 1;
        await supabaseAdmin
          .from('notificacoes_push')
          .update({
            status: 'falhou',
            tentativas,
            proxima_tentativa_em: new Date(Date.now() + tentativas * 60_000).toISOString(),
            ultimo_erro: error instanceof Error ? error.message.slice(0, 240) : 'Falha Web Push',
          })
          .eq('id', item.id);
      }
    }
  }
}

export function startPushWorker() {
  if (!env.WEB_PUSH_ENABLED) return null;
  if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY) return null;
  webpush.setVapidDetails(env.VAPID_SUBJECT, env.VAPID_PUBLIC_KEY, env.VAPID_PRIVATE_KEY);
  const worker = new PushWorker();
  worker.start();
  logger.info('Worker Web Push iniciado');
  return worker;
}
