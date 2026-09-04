import { type AsaasWebhook } from '@quero-cuidar/shared';

import { supabaseAdmin } from '../../config/supabase';
import { AppError } from '../../shared/errors/app-error';
import { mapearStatusEventoAsaas } from './pagamentos.service';
import type { PagamentosWebhookContract } from './pagamentos.types';

function webhookDataError() {
  return new AppError(
    'SERVICO_DADOS_INDISPONIVEL',
    'Nao foi possivel processar o evento financeiro.',
    503,
  );
}

export class PagamentosWebhookService implements PagamentosWebhookContract {
  // eslint-disable-next-line complexity
  async processarWebhook(evento: AsaasWebhook) {
    const payload = {
      payment: evento.payment
        ? {
            id: evento.payment.id,
            externalReference: evento.payment.externalReference ?? null,
            status: evento.payment.status ?? null,
            value: evento.payment.value ?? null,
          }
        : null,
      transfer: evento.transfer
        ? {
            id: evento.transfer.id,
            externalReference: evento.transfer.externalReference ?? null,
            status: evento.transfer.status ?? null,
          }
        : null,
    };
    const inserted = await supabaseAdmin
      .from('webhooks_asaas')
      .insert({ evento_id: evento.id, evento: evento.event, payload, tentativas: 1 })
      .select('id,processado_em')
      .maybeSingle<{ id: string; processado_em: string | null }>();
    let webhookId = inserted.data?.id;
    if (inserted.error?.code === '23505') {
      const existing = await supabaseAdmin
        .from('webhooks_asaas')
        .select('id,processado_em,tentativas')
        .eq('evento_id', evento.id)
        .single<{ id: string; processado_em: string | null; tentativas: number }>();
      if (existing.error || !existing.data) throw webhookDataError();
      if (existing.data.processado_em) return;
      webhookId = existing.data.id;
      await supabaseAdmin
        .from('webhooks_asaas')
        .update({ tentativas: existing.data.tentativas + 1, erro: null })
        .eq('id', webhookId);
    } else if (inserted.error || !webhookId) {
      throw webhookDataError();
    }
    try {
      const status = mapearStatusEventoAsaas(evento.event);
      if (status && evento.payment) {
        const update: Record<string, unknown> = { status };
        if (status === 'RECEIVED' || status === 'CONFIRMED')
          update.pago_em = new Date().toISOString();
        if (status === 'REFUNDED') {
          update.estorno_status = 'concluido';
          update.estornado_em = new Date().toISOString();
          update.repasse_status = 'bloqueado';
        }
        if (status === 'CHARGEBACK') update.repasse_status = 'bloqueado';
        let query = supabaseAdmin.from('pagamentos').update(update);
        query = evento.payment.externalReference
          ? query.eq('asaas_external_reference', evento.payment.externalReference)
          : query.eq('asaas_cobranca_id', evento.payment.id);
        if (status === 'PENDING' || status === 'OVERDUE') query = query.eq('status', 'PENDING');
        const { error } = await query;
        if (error) throw webhookDataError();
      }
      if (evento.event === 'TRANSFER_DONE' && evento.transfer) {
        const { error } = await supabaseAdmin
          .from('pagamentos')
          .update({ repasse_status: 'concluido', transferido_em: new Date().toISOString() })
          .eq('asaas_transfer_id', evento.transfer.id);
        if (error) throw webhookDataError();
      }
      const { error } = await supabaseAdmin
        .from('webhooks_asaas')
        .update({ processado_em: new Date().toISOString(), erro: null })
        .eq('id', webhookId);
      if (error) throw webhookDataError();
    } catch (error) {
      await supabaseAdmin
        .from('webhooks_asaas')
        .update({
          erro: error instanceof Error ? error.message.slice(0, 240) : 'Falha desconhecida',
        })
        .eq('id', webhookId);
      throw error;
    }
  }
}
