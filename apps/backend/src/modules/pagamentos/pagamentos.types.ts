import type { AsaasWebhook, CriarCobrancaBody, Pagamento, Usuario } from '@quero-cuidar/shared';

export interface PagamentosServiceContract {
  criarCobranca: (
    usuario: Usuario,
    accessToken: string,
    input: CriarCobrancaBody,
  ) => Promise<Pagamento>;
  buscar: (usuario: Usuario, accessToken: string, pagamentoId: string) => Promise<Pagamento>;
  buscarPorPlantao: (
    usuario: Usuario,
    accessToken: string,
    plantaoId: string,
  ) => Promise<Pagamento | null>;
  solicitarEstorno: (
    usuario: Usuario,
    accessToken: string,
    pagamentoId: string,
  ) => Promise<Pagamento>;
}

export interface PagamentosWebhookContract {
  processarWebhook: (evento: AsaasWebhook) => Promise<void>;
}
