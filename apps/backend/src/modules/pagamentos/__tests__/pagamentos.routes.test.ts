import type { AsaasWebhook, Pagamento, Usuario } from '@quero-cuidar/shared';
import express, { type RequestHandler } from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { errorHandler } from '../../../shared/middlewares/error-handler';
import { createAsaasWebhookRoutes, createPagamentosRoutes } from '../pagamentos.routes';
import type { PagamentosServiceContract, PagamentosWebhookContract } from '../pagamentos.types';

const familia: Usuario = {
  id: 'd7d7308f-29b6-4c7a-8f76-60f63f17dc71',
  email: 'familia@example.com',
  tipo: 'familia',
  perfilCompleto: true,
  emailVerificado: true,
  mfaAtivo: false,
};
const plantaoId = 'd4858cf2-9620-43dd-b7d8-e5b572d353f0';
const accessToken = 'test-token';
const pagamento: Pagamento = {
  id: 'a4b572c0-c5cd-4e6a-b89e-05b60601140c',
  plantaoId,
  metodo: 'PIX',
  valorBruto: 200,
  taxaPlataforma: 30,
  taxaSelo: 'sem_selo',
  taxaPercentual: 0.15,
  taxaPolitica: 'selo_versionada',
  valorLiquido: 170,
  status: 'PENDING',
  repasseStatus: 'pendente',
  estornoStatus: 'nenhum',
  confirmacaoCheckinStatus: 'aguardando_checkin',
  confirmadoCheckinEm: null,
  invoiceUrl: 'https://sandbox.asaas.com/i/123',
  pixQrCode: 'base64-image',
  pixCopiaCola: 'pix-copy',
  boletoUrl: null,
  contestacaoAte: null,
  pagoEm: null,
  transferidoEm: null,
  estornadoEm: null,
  criadoEm: '2026-07-27T12:00:00.000Z',
  atualizadoEm: '2026-07-27T12:00:00.000Z',
};

function createService(): PagamentosServiceContract & PagamentosWebhookContract {
  return {
    criarCobranca: vi.fn(async () => pagamento),
    buscar: vi.fn(async () => pagamento),
    buscarPorPlantao: vi.fn(async () => pagamento),
    solicitarEstorno: vi.fn(async () => ({ ...pagamento, estornoStatus: 'solicitado' as const })),
    processarWebhook: vi.fn(async (_evento: AsaasWebhook) => undefined),
  };
}

const authenticate: RequestHandler = (_req, res, next) => {
  res.locals.usuario = familia;
  res.locals.accessToken = accessToken;
  next();
};

describe('rotas de pagamentos', () => {
  let service: PagamentosServiceContract & PagamentosWebhookContract;

  beforeEach(() => {
    service = createService();
  });

  it('valida e cria cobranca do plantao', async () => {
    const app = express();
    app.use(express.json());
    app.use('/api/v1', createPagamentosRoutes(service, authenticate));
    app.use(errorHandler);
    const result = await request(app)
      .post('/api/v1/pagamentos/cobrar')
      .send({ plantaoId, metodo: 'PIX' });
    expect(result.status).toBe(201);
    expect(service.criarCobranca).toHaveBeenCalledWith(familia, accessToken, {
      plantaoId,
      metodo: 'PIX',
    });
  });

  it('rejeita token incorreto antes de processar webhook', async () => {
    const app = express();
    app.use(express.json());
    app.use(createAsaasWebhookRoutes(service, 'token-correto'));
    app.use(errorHandler);
    const result = await request(app)
      .post('/webhooks/asaas')
      .set('asaas-access-token', 'token-errado')
      .send({ id: 'evt_1', event: 'PAYMENT_RECEIVED' });
    expect(result.status).toBe(401);
    expect(service.processarWebhook).not.toHaveBeenCalled();
  });

  it('aceita webhook valido e responde rapidamente com 200', async () => {
    const app = express();
    app.use(express.json());
    app.use(createAsaasWebhookRoutes(service, 'token-correto'));
    app.use(errorHandler);
    const result = await request(app)
      .post('/webhooks/asaas')
      .set('asaas-access-token', 'token-correto')
      .send({
        id: 'evt_1',
        event: 'PAYMENT_RECEIVED',
        payment: { id: 'pay_1', externalReference: plantaoId },
      });
    expect(result.status).toBe(200);
    expect(service.processarWebhook).toHaveBeenCalledTimes(1);
  });
});
