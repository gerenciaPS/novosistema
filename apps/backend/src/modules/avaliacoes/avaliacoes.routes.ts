import {
  AvaliacaoPlantaoParamSchema,
  AvaliacaoIdParamSchema,
  AvaliacaoProfissionalParamSchema,
  CriarAvaliacaoBodySchema,
  ResponderAvaliacaoBodySchema,
  type Usuario,
} from '@quero-cuidar/shared';
import { Router, type RequestHandler } from 'express';

import { asyncRoute } from '../../shared/utils/async-route';
import { authenticateRequest } from '../auth/auth.middleware';
import { AuthService } from '../auth/auth.service';
import { AvaliacoesService } from './avaliacoes.service';
import type { AvaliacoesServiceContract } from './avaliacoes.types';

export function createAvaliacoesRoutes(
  service: AvaliacoesServiceContract = new AvaliacoesService(),
  authenticate: RequestHandler = authenticateRequest(new AuthService()),
) {
  const router = Router();
  router.use(['/plantoes', '/profissionais', '/avaliacoes'], authenticate);

  router.post(
    '/plantoes/:id/avaliar',
    asyncRoute(async (req, res) => {
      const { id } = AvaliacaoPlantaoParamSchema.parse(req.params);
      const input = CriarAvaliacaoBodySchema.parse(req.body);
      const data = await service.criar(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        id,
        input,
      );
      res.status(201).json({ data });
    }),
  );

  router.get(
    '/avaliacoes/recebidas',
    asyncRoute(async (_req, res) => {
      const data = await service.listarRecebidas(res.locals.accessToken as string);
      res.json({ data });
    }),
  );

  router.post(
    '/avaliacoes/:id/responder',
    asyncRoute(async (req, res) => {
      const { id } = AvaliacaoIdParamSchema.parse(req.params);
      const input = ResponderAvaliacaoBodySchema.parse(req.body);
      const data = await service.responder(res.locals.accessToken as string, id, input);
      res.status(201).json({ data });
    }),
  );

  router.get(
    '/profissionais/:profissionalId/avaliacoes',
    asyncRoute(async (req, res) => {
      const { profissionalId } = AvaliacaoProfissionalParamSchema.parse(req.params);
      const data = await service.listarPublicas(res.locals.accessToken as string, profissionalId);
      res.json({ data });
    }),
  );

  router.get(
    '/profissionais/:profissionalId/score',
    asyncRoute(async (req, res) => {
      const { profissionalId } = AvaliacaoProfissionalParamSchema.parse(req.params);
      const data = await service.obterReputacao(res.locals.accessToken as string, profissionalId);
      res.json({ data });
    }),
  );

  return router;
}

export const avaliacoesRoutes = createAvaliacoesRoutes();
