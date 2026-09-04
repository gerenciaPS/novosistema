import {
  PlantaoIdParamSchema,
  SeriePlantaoParamSchema,
  SolicitarRecorrenciaPlantaoBodySchema,
  type Usuario,
} from '@quero-cuidar/shared';
import type { Router } from 'express';

import { asyncRoute } from '../../shared/utils/async-route';
import type { PlantoesServiceContract } from './plantoes.types';

export function registerPlantoesRecorrenciaRoutes(
  router: Router,
  service: PlantoesServiceContract,
) {
  router.post(
    '/plantoes/:id/recorrencia',
    asyncRoute(async (req, res) => {
      const { id } = PlantaoIdParamSchema.parse(req.params);
      const input = SolicitarRecorrenciaPlantaoBodySchema.parse(req.body);
      const data = await service.solicitarRecorrencia(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        id,
        input,
      );
      res.status(201).json({ data });
    }),
  );

  router.get(
    '/plantoes/:id/recorrencia',
    asyncRoute(async (req, res) => {
      const { id } = PlantaoIdParamSchema.parse(req.params);
      res.json({
        data: await service.buscarRecorrencia(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
          id,
        ),
      });
    }),
  );

  router.post(
    '/plantoes/:id/recorrencia/:serieId/aceitar',
    asyncRoute(async (req, res) => {
      const { id, serieId } = SeriePlantaoParamSchema.parse(req.params);
      res.json({
        data: await service.aceitarRecorrencia(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
          id,
          serieId,
        ),
      });
    }),
  );

  router.post(
    '/plantoes/:id/recorrencia/:serieId/recusar',
    asyncRoute(async (req, res) => {
      const { id, serieId } = SeriePlantaoParamSchema.parse(req.params);
      res.json({
        data: await service.recusarRecorrencia(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
          id,
          serieId,
        ),
      });
    }),
  );
}
