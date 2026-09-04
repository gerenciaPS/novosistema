import { env } from '../../config/env';
import { logger } from '../../config/logger';
import { supabaseAdmin } from '../../config/supabase';

export class PlantoesWorker {
  private running = false;
  private timer: NodeJS.Timeout | null = null;

  start() {
    if (this.timer) return;
    void this.processar();
    this.timer = setInterval(() => void this.processar(), 5 * 60_000);
    this.timer.unref();
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  async processar(agora = new Date()) {
    if (this.running) return;
    this.running = true;
    try {
      const { error } = await supabaseAdmin.rpc('expirar_plantoes_abertos', {
        p_agora: agora.toISOString(),
      });
      if (error) throw error;
    } catch (error) {
      logger.error(
        { error: error instanceof Error ? error.message : 'erro desconhecido' },
        'Falha ao expirar plantoes abertos',
      );
    } finally {
      this.running = false;
    }
  }
}

export function startPlantoesWorker() {
  if (!env.PLANTOES_WORKER_ENABLED) return null;
  const worker = new PlantoesWorker();
  worker.start();
  logger.info('Worker de expiracao de plantoes iniciado');
  return worker;
}
