import {
  AtualizarProntuarioMinimoBodySchema,
  PlantaoIdParamSchema,
  RegistrarCheckoutBodySchema,
  RegistrarPresencaBodySchema,
  SolicitacaoPresencaParamSchema,
  SolicitarCheckoutExcepcionalBodySchema,
  SolicitarPresencaExcepcionalBodySchema,
  SolicitarUploadPresencaBodySchema,
  type Usuario,
} from '@quero-cuidar/shared';
import { Router, type RequestHandler } from 'express';

import { asyncRoute } from '../../shared/utils/async-route';
import { AuthService } from '../auth/auth.service';
import { authenticateRequest } from '../auth/auth.middleware';
import { PresencaService } from './presenca.service';
import type { PresencaServiceContract } from './presenca.types';

export function createPresencaRoutes(
  service: PresencaServiceContract = new PresencaService(),
  authenticate: RequestHandler = authenticateRequest(new AuthService()),
) {
  const router = Router();
  router.use(['/plantoes/:id/presenca', '/solicitacoes-presenca/:id'], authenticate);

  router.post(
    '/plantoes/:id/presenca/upload',
    asyncRoute(async (req, res) => {
      const { id } = PlantaoIdParamSchema.parse(req.params);
      const input = SolicitarUploadPresencaBodySchema.parse(req.body);
      res.status(201).json({
        data: await service.solicitarUpload(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
          id,
          input,
        ),
      });
    }),
  );

  router.post(
    '/plantoes/:id/checkin',
    authenticate,
    asyncRoute(async (req, res) => {
      const { id } = PlantaoIdParamSchema.parse(req.params);
      const input = RegistrarPresencaBodySchema.parse(req.body);
      res.status(201).json({
        data: await service.registrarCheckin(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
          id,
          input,
        ),
      });
    }),
  );

  router.post(
    '/plantoes/:id/checkout',
    authenticate,
    asyncRoute(async (req, res) => {
      const { id } = PlantaoIdParamSchema.parse(req.params);
      const input = RegistrarCheckoutBodySchema.parse(req.body);
      res.status(201).json({
        data: await service.registrarCheckout(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
          id,
          input,
        ),
      });
    }),
  );

  router.post(
    '/plantoes/:id/checkin-excepcional',
    authenticate,
    asyncRoute(async (req, res) => {
      const { id } = PlantaoIdParamSchema.parse(req.params);
      const input = SolicitarPresencaExcepcionalBodySchema.parse(req.body);
      res.status(201).json({
        data: await service.solicitarExcecao(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
          id,
          'checkin',
          input,
        ),
      });
    }),
  );

  router.post(
    '/plantoes/:id/checkout-excepcional',
    authenticate,
    asyncRoute(async (req, res) => {
      const { id } = PlantaoIdParamSchema.parse(req.params);
      const input = SolicitarCheckoutExcepcionalBodySchema.parse(req.body);
      res.status(201).json({
        data: await service.solicitarExcecaoCheckout(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
          id,
          'checkout',
          input,
        ),
      });
    }),
  );

  router.get(
    '/plantoes/:id/eventos-presenca',
    authenticate,
    asyncRoute(async (req, res) => {
      const { id } = PlantaoIdParamSchema.parse(req.params);
      res.json({
        data: await service.listarEventos(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
          id,
        ),
      });
    }),
  );

  router.get(
    '/plantoes/:id/solicitacoes-presenca',
    authenticate,
    asyncRoute(async (req, res) => {
      const { id } = PlantaoIdParamSchema.parse(req.params);
      res.json({
        data: await service.listarSolicitacoes(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
          id,
        ),
      });
    }),
  );

  router.get(
    '/plantoes/:id/prontuario-minimo',
    authenticate,
    asyncRoute(async (req, res) => {
      const { id } = PlantaoIdParamSchema.parse(req.params);
      res.json({
        data: await service.buscarProntuario(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
          id,
        ),
      });
    }),
  );

  router.put(
    '/plantoes/:id/prontuario-minimo',
    authenticate,
    asyncRoute(async (req, res) => {
      const { id } = PlantaoIdParamSchema.parse(req.params);
      const input = AtualizarProntuarioMinimoBodySchema.parse(req.body);
      res.json({
        data: await service.atualizarProntuario(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
          id,
          input,
        ),
      });
    }),
  );

  router.post(
    '/solicitacoes-presenca/:id/aprovar',
    asyncRoute(async (req, res) => {
      const { id } = SolicitacaoPresencaParamSchema.parse(req.params);
      res.json({
        data: await service.responderSolicitacao(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
          id,
          true,
        ),
      });
    }),
  );

  router.post(
    '/solicitacoes-presenca/:id/recusar',
    asyncRoute(async (req, res) => {
      const { id } = SolicitacaoPresencaParamSchema.parse(req.params);
      res.json({
        data: await service.responderSolicitacao(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
          id,
          false,
        ),
      });
    }),
  );

  return router;
}

export const presencaRoutes = createPresencaRoutes();
