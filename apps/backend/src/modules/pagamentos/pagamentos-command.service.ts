import { ERROR_CODES, type CriarCobrancaBody, type Pagamento } from '@quero-cuidar/shared';

import { supabaseAdmin } from '../../config/supabase';
import { AppError } from '../../shared/errors/app-error';

export interface PagamentoCommandRow {
  id: string;
  plantao_id: string;
  metodo: Pagamento['metodo'];
  valor_bruto: number;
  taxa_plataforma: number;
  taxa_selo: Pagamento['taxaSelo'];
  taxa_percentual: number;
  taxa_politica: Pagamento['taxaPolitica'];
  valor_liquido: number;
  status: Pagamento['status'];
  repasse_status: Pagamento['repasseStatus'];
  estorno_status: Pagamento['estornoStatus'];
  confirmacao_checkin_status: Pagamento['confirmacaoCheckinStatus'];
  confirmado_checkin_em: string | null;
  invoice_url: string | null;
  pix_qr_code: string | null;
  pix_copia_cola: string | null;
  boleto_url: string | null;
  contestacao_ate: string | null;
  pago_em: string | null;
  transferido_em: string | null;
  estornado_em: string | null;
  asaas_cobranca_id: string | null;
  asaas_external_reference: string;
  asaas_customer_id: string;
  integracao_status: 'criando' | 'pronto' | 'falhou';
  criado_em: string;
  atualizado_em: string;
}

export interface PagamentosCommandContract {
  registrarCustomer: (familiaId: string, customerId: string) => Promise<string>;
  iniciarCobranca: (
    familiaId: string,
    plantaoId: string,
    metodo: CriarCobrancaBody['metodo'],
  ) => Promise<PagamentoCommandRow>;
  concluirCobranca: (
    familiaId: string,
    pagamentoId: string,
    input: {
      cobrancaId: string;
      invoiceUrl: string | null;
      boletoUrl: string | null;
      pixQrCode: string | null;
      pixCopiaCola: string | null;
    },
  ) => Promise<PagamentoCommandRow>;
  falharCobranca: (familiaId: string, pagamentoId: string, erro: string) => Promise<void>;
  atualizarEstorno: (
    familiaId: string,
    pagamentoId: string,
    modo: 'analise_manual' | 'cancelado' | 'processando',
    ocorridoEm: string,
  ) => Promise<PagamentoCommandRow>;
}

function commandError() {
  return new AppError(
    ERROR_CODES.SERVICO_DADOS_INDISPONIVEL,
    'Nao foi possivel persistir o comando financeiro.',
    503,
  );
}

export class PagamentosCommandService implements PagamentosCommandContract {
  async registrarCustomer(familiaId: string, customerId: string) {
    const { data, error } = await supabaseAdmin.rpc('registrar_customer_familia_asaas', {
      p_familia_id: familiaId,
      p_customer_id: customerId,
    });
    if (error || typeof data !== 'string') throw commandError();
    return data;
  }

  async iniciarCobranca(familiaId: string, plantaoId: string, metodo: CriarCobrancaBody['metodo']) {
    const { data, error } = await supabaseAdmin
      .rpc('iniciar_cobranca_asaas', {
        p_familia_id: familiaId,
        p_plantao_id: plantaoId,
        p_metodo: metodo,
      })
      .single<PagamentoCommandRow>();
    if (error || !data) throw commandError();
    return data;
  }

  async concluirCobranca(
    familiaId: string,
    pagamentoId: string,
    input: {
      cobrancaId: string;
      invoiceUrl: string | null;
      boletoUrl: string | null;
      pixQrCode: string | null;
      pixCopiaCola: string | null;
    },
  ) {
    const { data, error } = await supabaseAdmin
      .rpc('concluir_cobranca_asaas', {
        p_familia_id: familiaId,
        p_pagamento_id: pagamentoId,
        p_cobranca_id: input.cobrancaId,
        p_invoice_url: input.invoiceUrl,
        p_boleto_url: input.boletoUrl,
        p_pix_qr_code: input.pixQrCode,
        p_pix_copia_cola: input.pixCopiaCola,
      })
      .single<PagamentoCommandRow>();
    if (error || !data) throw commandError();
    return data;
  }

  async falharCobranca(familiaId: string, pagamentoId: string, erro: string) {
    const { error } = await supabaseAdmin.rpc('falhar_cobranca_asaas', {
      p_familia_id: familiaId,
      p_pagamento_id: pagamentoId,
      p_erro: erro,
    });
    if (error) throw commandError();
  }

  async atualizarEstorno(
    familiaId: string,
    pagamentoId: string,
    modo: 'analise_manual' | 'cancelado' | 'processando',
    ocorridoEm: string,
  ) {
    const { data, error } = await supabaseAdmin
      .rpc('atualizar_estorno_pagamento_asaas', {
        p_familia_id: familiaId,
        p_pagamento_id: pagamentoId,
        p_modo: modo,
        p_ocorrido_em: ocorridoEm,
      })
      .single<PagamentoCommandRow>();
    if (error || !data) throw commandError();
    return data;
  }
}
