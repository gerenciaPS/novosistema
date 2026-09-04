import { env } from '../../config/env';
import { logger } from '../../config/logger';
import { supabaseAdmin } from '../../config/supabase';
import { AsaasProvider, type AsaasProviderContract } from './asaas.provider';

interface RepasseReservado {
  pagamento_id: string;
  wallet_id: string;
  valor: number;
  referencia: string;
}

interface EstornoPendente {
  id: string;
  asaas_cobranca_id: string | null;
  status: 'PENDING' | 'RECEIVED' | 'CONFIRMED' | 'OVERDUE';
}

const INTERVALO_WORKER_MS = 60_000;

export class PagamentosWorker {
  private running = false;
  private timer: NodeJS.Timeout | null = null;

  constructor(private readonly provider: AsaasProviderContract) {}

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
      await this.processarEstornos();
      const { data, error } = await supabaseAdmin.rpc('reservar_repasses_asaas', { p_limite: 20 });
      if (error) {
        logger.error({ code: error.code }, 'Falha ao reservar repasses Asaas');
        return;
      }
      const items = (data ?? []) as unknown as RepasseReservado[];
      for (const item of items) await this.processarRepasse(item);
    } finally {
      this.running = false;
    }
  }

  private async processarEstornos() {
    const { data, error } = await supabaseAdmin
      .from('pagamentos')
      .select('id,asaas_cobranca_id,status')
      .in('estorno_status', ['solicitado', 'falhou'])
      .in('status', ['PENDING', 'RECEIVED', 'CONFIRMED', 'OVERDUE'])
      .order('estorno_solicitado_em', { ascending: true })
      .limit(20)
      .returns<EstornoPendente[]>();
    if (error) {
      logger.error({ code: error.code }, 'Falha ao consultar estornos Asaas');
      return;
    }
    for (const item of data ?? []) await this.processarEstorno(item);
  }

  private async processarEstorno(item: EstornoPendente) {
    const { data: acquired, error: acquireError } = await supabaseAdmin
      .from('pagamentos')
      .update({ estorno_status: 'processando' })
      .eq('id', item.id)
      .in('estorno_status', ['solicitado', 'falhou'])
      .select('id')
      .maybeSingle<{ id: string }>();
    if (acquireError || !acquired) return;
    try {
      if (!item.asaas_cobranca_id) throw new Error('Cobranca Asaas ainda nao identificada.');
      if (item.status === 'PENDING' || item.status === 'OVERDUE') {
        await this.provider.cancelarCobranca(item.asaas_cobranca_id);
        await supabaseAdmin
          .from('pagamentos')
          .update({
            status: 'CANCELLED',
            estorno_status: 'concluido',
            estornado_em: new Date().toISOString(),
          })
          .eq('id', item.id);
        return;
      }
      await this.provider.estornarCobranca(item.asaas_cobranca_id, 'Cancelamento com mais de 24h');
      await supabaseAdmin
        .from('pagamentos')
        .update({ estorno_status: 'processando' })
        .eq('id', item.id);
    } catch (error) {
      await supabaseAdmin
        .from('pagamentos')
        .update({
          estorno_status: 'falhou',
          ultimo_erro_integracao:
            error instanceof Error ? error.message.slice(0, 240) : 'Falha desconhecida',
        })
        .eq('id', item.id);
      logger.warn({ pagamentoId: item.id }, 'Falha ao processar estorno automatico');
    }
  }

  private async processarRepasse(item: RepasseReservado) {
    try {
      const externalReference = `pagamento:${item.pagamento_id}`;
      const result =
        (await this.provider.buscarTransferenciaPorReferencia(externalReference)) ??
        (await this.provider.transferirParaWallet({
          walletId: item.wallet_id,
          value: Number(item.valor),
          externalReference,
        }));
      await supabaseAdmin
        .from('pagamentos')
        .update({
          asaas_transfer_id: result.id,
          repasse_status: result.status === 'DONE' ? 'concluido' : 'processando',
          transferido_em: result.status === 'DONE' ? new Date().toISOString() : null,
          ultimo_erro_integracao: null,
        })
        .eq('id', item.pagamento_id);
    } catch (error) {
      const message = error instanceof Error ? error.message.slice(0, 240) : 'Falha desconhecida';
      await supabaseAdmin
        .from('pagamentos')
        .update({
          repasse_status: 'falhou',
          proxima_tentativa_repasse_em: new Date(Date.now() + 5 * 60_000).toISOString(),
          ultimo_erro_integracao: message,
        })
        .eq('id', item.pagamento_id);
      logger.warn({ pagamentoId: item.pagamento_id }, 'Falha ao transferir pagamento');
    }
  }
}

export function startPagamentosWorker() {
  if (!env.ASAAS_ENABLED) {
    logger.info('Integracao Asaas desabilitada por feature flag');
    return null;
  }
  const worker = new PagamentosWorker(
    new AsaasProvider({ apiKey: env.ASAAS_API_KEY ?? '', baseUrl: env.ASAAS_BASE_URL }),
  );
  worker.start();
  logger.info('Worker de repasses Asaas iniciado');
  return worker;
}
