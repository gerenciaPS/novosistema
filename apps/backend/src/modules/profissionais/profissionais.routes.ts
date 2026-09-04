import {
  BuscaProfissionaisQuerySchema,
  ProfissionalIdParamSchema,
  type Usuario,
} from '@quero-cuidar/shared';
import { Router, type RequestHandler } from 'express';

import { asyncRoute } from '../../shared/utils/async-route';
import { AuthService } from '../auth/auth.service';
import { authenticateRequest } from '../auth/auth.middleware';
import { ProfissionaisService } from './profissionais.service';
import type { ProfissionaisServiceContract } from './profissionais.types';

export function createProfissionaisRoutes(
  service: ProfissionaisServiceContract = new ProfissionaisService(),
  authenticate: RequestHandler = authenticateRequest(new AuthService()),
) {
  const router = Router();
  router.use(['/profissionais', '/favoritos'], authenticate);

  router.get(
    '/profissionais/buscar',
    asyncRoute(async (req, res) => {
      res.json(
        await service.buscar(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
          BuscaProfissionaisQuerySchema.parse(req.query),
        ),
      );
    }),
  );
  router.get(
    '/profissionais/:profissionalId',
    asyncRoute(async (req, res) => {
      const { profissionalId } = ProfissionalIdParamSchema.parse(req.params);
      res.json({
        data: await service.detalhar(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
          profissionalId,
        ),
      });
    }),
  );
  router.get(
    '/favoritos',
    asyncRoute(async (_req, res) => {
      res.json({
        data: await service.listarFavoritos(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
        ),
      });
    }),
  );
  router.post(
    '/favoritos/:profissionalId',
    asyncRoute(async (req, res) => {
      const { profissionalId } = ProfissionalIdParamSchema.parse(req.params);
      await service.favoritar(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        profissionalId,
      );
      res.status(204).send();
    }),
  );
  router.delete(
    '/favoritos/:profissionalId',
    asyncRoute(async (req, res) => {
      const { profissionalId } = ProfissionalIdParamSchema.parse(req.params);
      await service.desfavoritar(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        profissionalId,
      );
      res.status(204).send();
    }),
  );
  return router;
}

export const profissionaisRoutes = createProfissionaisRoutes();
