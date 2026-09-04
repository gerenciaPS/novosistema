import {
  ERROR_CODES,
  PagamentoSchema,
  STATUS_PLANTAO,
  type CriarCobrancaBody,
  type StatusPagamento,
  type Usuario,
} from '@quero-cuidar/shared';

import { env } from '../../config/env';
import { supabaseAuth } from '../../config/supabase';
import { AppError } from '../../shared/errors/app-error';
import { AsaasProvider, type AsaasProviderContract } from './asaas.provider';
import {
  PagamentosCommandService,
  type PagamentoCommandRow,
  type PagamentosCommandContract,
} from './pagamentos-command.service';
import type { PagamentosServiceContract } from './pagamentos.types';

type PagamentoRow = PagamentoCommandRow;
type AuthClient = ReturnType<typeof supabaseAuth>;

interface PlantaoPagamentoRow {
  id: string;
  familia_id: string;
  profissional_id: string | null;
  status: string;
  inicio: string;
  valor_bruto: number;
  taxa_plataforma: number;
  taxa_selo: PagamentoCommandRow['taxa_selo'];
  taxa_percentual: number;
  taxa_politica: PagamentoCommandRow['taxa_politica'];
  valor_liquido: number;
}

interface PerfilFamiliaPagamentoRow {
  asaas_customer_id: string | null;
  cpf: string;
  nome_completo: string;
  telefone: string;
  cep: string;
  logradouro: string;
  numero: string;
  complemento: string | null;
  bairro: string;
}

const PAGAMENTO_SELECT =
  'id,plantao_id,metodo,valor_bruto,taxa_plataforma,valor_liquido,status,repasse_status,' +
  'taxa_selo,taxa_percentual,taxa_politica,' +
  'estorno_status,invoice_url,pix_qr_code,pix_copia_cola,boleto_url,contestacao_ate,pago_em,' +
  'transferido_em,estornado_em,confirmacao_checkin_status,confirmado_checkin_em,' +
  'asaas_cobranca_id,asaas_external_reference,integracao_status,' +
  'asaas_customer_id,criado_em,atualizado_em';

export function mapearStatusEventoAsaas(evento: string): StatusPagamento | null {
  if (['PAYMENT_RECEIVED', 'PAYMENT_RECEIVED_IN_CASH'].includes(evento)) return 'RECEIVED';
  if (evento === 'PAYMENT_CONFIRMED') return 'CONFIRMED';
  if (evento === 'PAYMENT_OVERDUE') return 'OVERDUE';
  if (evento === 'PAYMENT_REFUNDED') return 'REFUNDED';
  if (evento.startsWith('PAYMENT_CHARGEBACK')) return 'CHARGEBACK';
  if (['PAYMENT_DELETED', 'PAYMENT_RESTORED'].includes(evento)) {
    return evento === 'PAYMENT_DELETED' ? 'CANCELLED' : 'PENDING';
  }
  if (evento === 'PAYMENT_CREATED') return 'PENDING';
  return null;
}

export function horasAte(data: string, now = new Date()) {
  return (new Date(data).getTime() - now.getTime()) / 3_600_000;
}

function mapPagamento(row: PagamentoRow) {
  return PagamentoSchema.parse({
    id: row.id,
    plantaoId: row.plantao_id,
    metodo: row.metodo,
    valorBruto: Number(row.valor_bruto),
    taxaPlataforma: Number(row.taxa_plataforma),
    taxaSelo: row.taxa_selo,
    taxaPercentual: Number(row.taxa_percentual),
    taxaPolitica: row.taxa_politica,
    valorLiquido: Number(row.valor_liquido),
    status: row.status,
    repasseStatus: row.repasse_status,
    estornoStatus: row.estorno_status,
    confirmacaoCheckinStatus: row.confirmacao_checkin_status,
    confirmadoCheckinEm: row.confirmado_checkin_em,
    invoiceUrl: row.invoice_url,
    pixQrCode: row.pix_qr_code,
    pixCopiaCola: row.pix_copia_cola,
    boletoUrl: row.boleto_url,
    contestacaoAte: row.contestacao_ate,
    pagoEm: row.pago_em,
    transferidoEm: row.transferido_em,
    estornadoEm: row.estornado_em,
    criadoEm: row.criado_em,
    atualizadoEm: row.atualizado_em,
  });
}

function dataError() {
  return new AppError(
    ERROR_CODES.SERVICO_DADOS_INDISPONIVEL,
    'Nao foi possivel acessar os pagamentos.',
    503,
  );
}

function paymentNotFound() {
  return new AppError(ERROR_CODES.PAGAMENTO_NAO_ENCONTRADO, 'Pagamento nao encontrado.', 404);
}

function paymentUnavailable(message: string) {
  return new AppError(ERROR_CODES.PAGAMENTO_INDISPONIVEL, message, 409);
}

export class PagamentosService implements PagamentosServiceContract {
  constructor(
    private readonly provider: AsaasProviderContract = new AsaasProvider({
      apiKey: env.ASAAS_API_KEY ?? '',
      baseUrl: env.ASAAS_BASE_URL,
    }),
    private readonly commands: PagamentosCommandContract = new PagamentosCommandService(),
  ) {}

  private ensureEnabled() {
    if (!env.ASAAS_ENABLED) {
      throw new AppError(
        ERROR_CODES.SERVICO_PAGAMENTO_INDISPONIVEL,
        'Os pagamentos estao temporariamente desabilitados.',
        503,
      );
    }
  }

  private async buscarRow(client: AuthClient, pagamentoId: string) {
    const { data, error } = await client
      .from('pagamentos')
      .select(PAGAMENTO_SELECT)
      .eq('id', pagamentoId)
      .maybeSingle<PagamentoRow>();
    if (error) throw dataError();
    if (!data) throw paymentNotFound();
    return data;
  }

  private async buscarPlantao(client: AuthClient, plantaoId: string) {
    const { data, error } = await client
      .from('plantoes')
      .select(
        'id,familia_id,profissional_id,status,inicio,valor_bruto,taxa_plataforma,' +
          'taxa_selo,taxa_percentual,taxa_politica,valor_liquido',
      )
      .eq('id', plantaoId)
      .is('deletado_em', null)
      .maybeSingle<PlantaoPagamentoRow>();
    if (error) throw dataError();
    if (!data) {
      throw new AppError(ERROR_CODES.PLANTAO_NAO_ENCONTRADO, 'Plantao nao encontrado.', 404);
    }
    return data;
  }

  private ensureParticipant(usuario: Usuario, plantao: PlantaoPagamentoRow) {
    if (usuario.id !== plantao.familia_id && usuario.id !== plantao.profissional_id) {
      throw paymentNotFound();
    }
  }

  private async garantirCustomer(client: AuthClient, usuario: Usuario) {
    const { data, error } = await client
      .from('perfis_familia')
      .select(
        'asaas_customer_id,cpf,nome_completo,telefone,cep,logradouro,numero,complemento,bairro',
      )
      .eq('usuario_id', usuario.id)
      .maybeSingle<PerfilFamiliaPagamentoRow>();
    if (error) throw dataError();
    if (!data) throw paymentUnavailable('Complete o perfil familiar antes de pagar um plantao.');
    if (data.asaas_customer_id) return data.asaas_customer_id;

    const existing = await this.provider.buscarClientePorReferencia(usuario.id);
    const customer =
      existing ??
      (await this.provider.criarCliente({
        name: data.nome_completo,
        cpfCnpj: data.cpf,
        email: usuario.email,
        mobilePhone: data.telefone,
        address: data.logradouro,
        addressNumber: data.numero,
        ...(data.complemento ? { complement: data.complemento } : {}),
        province: data.bairro,
        postalCode: data.cep,
        externalReference: usuario.id,
      }));
    return this.commands.registrarCustomer(usuario.id, customer.id);
  }

  private async concluirCriacao(
    usuario: Usuario,
    row: PagamentoRow,
    metodo: CriarCobrancaBody['metodo'],
  ) {
    const cobranca =
      (await this.provider.buscarCobrancaPorReferencia(row.asaas_external_reference)) ??
      (await this.provider.criarCobranca({
        customer: row.asaas_customer_id,
        billingType: metodo,
        value: Number(row.valor_bruto),
        dueDate: new Date().toISOString().slice(0, 10),
        description: `Plantao Quero Cuidar - ${new Date().toLocaleDateString('pt-BR')}`,
        externalReference: row.asaas_external_reference,
      }));
    const pix = metodo === 'PIX' ? await this.provider.obterPixQrCode(cobranca.id) : null;
    const data = await this.commands.concluirCobranca(usuario.id, row.id, {
      cobrancaId: cobranca.id,
      invoiceUrl: cobranca.invoiceUrl ?? null,
      boletoUrl:
        cobranca.bankSlipUrl ?? (metodo === 'BOLETO' ? (cobranca.invoiceUrl ?? null) : null),
      pixQrCode: pix?.encodedImage ?? null,
      pixCopiaCola: pix?.payload ?? null,
    });
    return mapPagamento(data);
  }

  async criarCobranca(usuario: Usuario, accessToken: string, input: CriarCobrancaBody) {
    this.ensureEnabled();
    if (usuario.tipo !== 'familia') {
      throw new AppError(ERROR_CODES.ACESSO_NEGADO, 'Somente a familia pode pagar o plantao.', 403);
    }
    const client = supabaseAuth(accessToken);
    const plantao = await this.buscarPlantao(client, input.plantaoId);
    if (plantao.familia_id !== usuario.id) throw paymentNotFound();
    if (plantao.status !== STATUS_PLANTAO.AGENDADO || !plantao.profissional_id) {
      throw paymentUnavailable('O pagamento fica disponivel quando o plantao estiver agendado.');
    }
    await this.garantirCustomer(client, usuario);
    const row = await this.commands.iniciarCobranca(usuario.id, plantao.id, input.metodo);
    if (row.metodo !== input.metodo) {
      throw paymentUnavailable(
        'Este plantao ja possui uma cobranca com outro metodo de pagamento.',
      );
    }
    if (row.asaas_cobranca_id && row.integracao_status === 'pronto') return mapPagamento(row);
    try {
      return await this.concluirCriacao(usuario, row, input.metodo);
    } catch (error) {
      await this.commands.falharCobranca(
        usuario.id,
        row.id,
        error instanceof Error ? error.message : 'Falha desconhecida',
      );
      throw new AppError(
        ERROR_CODES.SERVICO_PAGAMENTO_INDISPONIVEL,
        'Nao foi possivel gerar a cobranca. Tente novamente em instantes.',
        503,
      );
    }
  }

  async buscar(usuario: Usuario, accessToken: string, pagamentoId: string) {
    const client = supabaseAuth(accessToken);
    const row = await this.buscarRow(client, pagamentoId);
    const plantao = await this.buscarPlantao(client, row.plantao_id);
    this.ensureParticipant(usuario, plantao);
    return mapPagamento(row);
  }

  async buscarPorPlantao(usuario: Usuario, accessToken: string, plantaoId: string) {
    const client = supabaseAuth(accessToken);
    const plantao = await this.buscarPlantao(client, plantaoId);
    this.ensureParticipant(usuario, plantao);
    const { data, error } = await client
      .from('pagamentos')
      .select(PAGAMENTO_SELECT)
      .eq('plantao_id', plantaoId)
      .maybeSingle<PagamentoRow>();
    if (error) throw dataError();
    return data ? mapPagamento(data) : null;
  }

  async solicitarEstorno(usuario: Usuario, accessToken: string, pagamentoId: string) {
    this.ensureEnabled();
    if (usuario.tipo !== 'familia') {
      throw new AppError(
        ERROR_CODES.ACESSO_NEGADO,
        'Somente a familia pode solicitar estorno.',
        403,
      );
    }
    const client = supabaseAuth(accessToken);
    const row = await this.buscarRow(client, pagamentoId);
    const plantao = await this.buscarPlantao(client, row.plantao_id);
    if (plantao.familia_id !== usuario.id) throw paymentNotFound();
    if (row.status === 'REFUNDED' || row.status === 'CANCELLED') return mapPagamento(row);
    if (horasAte(plantao.inicio) <= 24) {
      const data = await this.commands.atualizarEstorno(
        usuario.id,
        row.id,
        'analise_manual',
        new Date().toISOString(),
      );
      return mapPagamento(data);
    }
    if (!row.asaas_cobranca_id) throw paymentUnavailable('A cobranca ainda esta sendo gerada.');
    if (row.status === 'PENDING' || row.status === 'OVERDUE') {
      await this.provider.cancelarCobranca(row.asaas_cobranca_id);
      const data = await this.commands.atualizarEstorno(
        usuario.id,
        row.id,
        'cancelado',
        new Date().toISOString(),
      );
      return mapPagamento(data);
    }
    await this.provider.estornarCobranca(row.asaas_cobranca_id, 'Cancelamento com mais de 24h');
    const data = await this.commands.atualizarEstorno(
      usuario.id,
      row.id,
      'processando',
      new Date().toISOString(),
    );
    return mapPagamento(data);
  }
}
