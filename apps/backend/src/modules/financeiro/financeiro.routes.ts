import { FinanceiroQuerySchema, type Usuario } from '@quero-cuidar/shared';
import { Router, type RequestHandler } from 'express';

import { asyncRoute } from '../../shared/utils/async-route';
import { authenticateRequest } from '../auth/auth.middleware';
import { AuthService } from '../auth/auth.service';
import { FinanceiroService } from './financeiro.service';
import type { FinanceiroServiceContract } from './financeiro.types';

export function createFinanceiroRoutes(
  service: FinanceiroServiceContract = new FinanceiroService(),
  authenticate: RequestHandler = authenticateRequest(new AuthService()),
) {
  const router = Router();
  router.use('/financeiro', authenticate);

  router.get(
    '/financeiro/familia/resumo',
    asyncRoute(async (req, res) => {
      const { mes } = FinanceiroQuerySchema.parse(req.query);
      const data = await service.resumoFamilia(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        mes,
      );
      res.json({ data });
    }),
  );

  router.get(
    '/financeiro/familia/extrato',
    asyncRoute(async (req, res) => {
      const { mes } = FinanceiroQuerySchema.parse(req.query);
      const data = await service.extratoFamilia(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        mes,
      );
      res.json({ data });
    }),
  );

  router.get(
    '/financeiro/profissional/resumo',
    asyncRoute(async (req, res) => {
      const { mes } = FinanceiroQuerySchema.parse(req.query);
      const data = await service.resumoProfissional(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        mes,
      );
      res.json({ data });
    }),
  );

  router.get(
    '/financeiro/profissional/extrato',
    asyncRoute(async (req, res) => {
      const { mes } = FinanceiroQuerySchema.parse(req.query);
      const data = await service.extratoProfissional(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        mes,
      );
      res.json({ data });
    }),
  );

  router.get(
    '/financeiro/profissional/projecao-semana',
    asyncRoute(async (_req, res) => {
      const data = await service.projecaoSemanal(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
      );
      res.json({ data });
    }),
  );

  return router;
}

export const financeiroRoutes = createFinanceiroRoutes();
