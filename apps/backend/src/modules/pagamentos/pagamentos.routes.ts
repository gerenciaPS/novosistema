import {
  AsaasWebhookSchema,
  CriarCobrancaBodySchema,
  PagamentoIdParamSchema,
  PagamentoPlantaoParamSchema,
  type Usuario,
} from '@quero-cuidar/shared';
import { Router, type RequestHandler } from 'express';
import crypto from 'node:crypto';

import { env } from '../../config/env';
import { asyncRoute } from '../../shared/utils/async-route';
import { AuthService } from '../auth/auth.service';
import { authenticateRequest } from '../auth/auth.middleware';
import { PagamentosService } from './pagamentos.service';
import { PagamentosWebhookService } from './pagamentos-webhook.service';
import type { PagamentosServiceContract, PagamentosWebhookContract } from './pagamentos.types';

export function validarTokenWebhook(recebido: string | undefined, esperado: string) {
  if (!recebido || !esperado) return false;
  const recebidoBuffer = Buffer.from(recebido);
  const esperadoBuffer = Buffer.from(esperado);
  return (
    recebidoBuffer.length === esperadoBuffer.length &&
    crypto.timingSafeEqual(recebidoBuffer, esperadoBuffer)
  );
}

export function createPagamentosRoutes(
  service: PagamentosServiceContract = new PagamentosService(),
  authenticate: RequestHandler = authenticateRequest(new AuthService()),
) {
  const router = Router();
  router.use('/pagamentos', authenticate);

  router.post(
    '/pagamentos/cobrar',
    asyncRoute(async (req, res) => {
      const input = CriarCobrancaBodySchema.parse(req.body);
      const data = await service.criarCobranca(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        input,
      );
      res.status(201).json({ data });
    }),
  );

  router.get(
    '/pagamentos/plantao/:plantaoId',
    asyncRoute(async (req, res) => {
      const { plantaoId } = PagamentoPlantaoParamSchema.parse(req.params);
      res.json({
        data: await service.buscarPorPlantao(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
          plantaoId,
        ),
      });
    }),
  );

  router.get(
    '/pagamentos/:id',
    asyncRoute(async (req, res) => {
      const { id } = PagamentoIdParamSchema.parse(req.params);
      res.json({
        data: await service.buscar(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
          id,
        ),
      });
    }),
  );

  router.post(
    '/pagamentos/:id/estornar',
    asyncRoute(async (req, res) => {
      const { id } = PagamentoIdParamSchema.parse(req.params);
      res.json({
        data: await service.solicitarEstorno(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
          id,
        ),
      });
    }),
  );

  return router;
}

export function createAsaasWebhookRoutes(
  service: PagamentosWebhookContract = new PagamentosWebhookService(),
  webhookToken = env.ASAAS_WEBHOOK_TOKEN ?? '',
) {
  const router = Router();
  router.post(
    '/webhooks/asaas',
    asyncRoute(async (req, res) => {
      const token = req.header('asaas-access-token');
      if (!validarTokenWebhook(token, webhookToken)) {
        res
          .status(401)
          .json({ error: { code: 'TOKEN_INVALIDO', message: 'Webhook nao autorizado.' } });
        return;
      }
      await service.processarWebhook(AsaasWebhookSchema.parse(req.body));
      res.status(200).json({ received: true });
    }),
  );
  return router;
}

export const pagamentosRoutes = createPagamentosRoutes();
export const asaasWebhookRoutes = createAsaasWebhookRoutes();
