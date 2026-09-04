import { createApp } from './app';
import { env } from './config/env';
import { logger } from './config/logger';
import { closeRedisClient } from './config/redis';
import { startEmailWorker } from './modules/notificacoes/email-worker';
import { startPagamentosWorker } from './modules/pagamentos/pagamentos-worker';
import { startReputacaoWorker } from './modules/avaliacoes/reputacao-worker';
import { startMateriaisWorker } from './modules/materiais/materiais-worker';
import { startPlantoesWorker } from './modules/plantoes/plantoes-worker';
import { startNotificacoesWorker } from './modules/notificacoes/notificacoes-worker';
import { startPushWorker } from './modules/notificacoes/push-worker';
import { startWhatsAppWorker } from './modules/notificacoes/whatsapp-worker';

const app = createApp();
const emailWorker = startEmailWorker();
const pagamentosWorker = startPagamentosWorker();
const reputacaoWorker = startReputacaoWorker();
const materiaisWorker = startMateriaisWorker();
const plantoesWorker = startPlantoesWorker();
const notificacoesWorker = startNotificacoesWorker();
const pushWorker = startPushWorker();
const whatsappWorker = startWhatsAppWorker();

const server = app.listen(env.PORT, () => {
  logger.info({ port: env.PORT }, 'Backend Quero Cuidar iniciado');
});

async function shutdown() {
  emailWorker?.stop();
  pagamentosWorker?.stop();
  reputacaoWorker?.stop();
  materiaisWorker?.stop();
  plantoesWorker?.stop();
  notificacoesWorker?.stop();
  pushWorker?.stop();
  whatsappWorker?.stop();
  server.close();
  await closeRedisClient();
}

process.once('SIGINT', () => void shutdown());
process.once('SIGTERM', () => void shutdown());
