import {
  CriarPlantaoBodySchema,
  DesistirPlantaoBodySchema,
  ManifestarInteressePlantaoBodySchema,
  NegociacaoPlantaoParamSchema,
  NegociarPlantaoBodySchema,
  PlantaoIdParamSchema,
  ProfissionalPlantaoParamSchema,
  ReagendamentoPlantaoParamSchema,
  ReagendarPlantaoBodySchema,
  type Usuario,
} from '@quero-cuidar/shared';
import { Router, type RequestHandler } from 'express';

import { asyncRoute } from '../../shared/utils/async-route';
import { AuthService } from '../auth/auth.service';
import { authenticateRequest } from '../auth/auth.middleware';
import { PlantoesService } from './plantoes.service';
import type { PlantoesServiceContract } from './plantoes.types';
import { registerPlantoesRecorrenciaRoutes } from './plantoes-recurrencia.routes';

export function createPlantoesRoutes(
  service: PlantoesServiceContract = new PlantoesService(),
  authenticate: RequestHandler = authenticateRequest(new AuthService()),
) {
  const router = Router();
  router.use('/plantoes', authenticate);

  router.get(
    '/plantoes',
    asyncRoute(async (_req, res) => {
      res.json({
        data: await service.listar(res.locals.usuario as Usuario, res.locals.accessToken as string),
      });
    }),
  );

  router.post(
    '/plantoes',
    asyncRoute(async (req, res) => {
      const input = CriarPlantaoBodySchema.parse(req.body);
      const data = await service.criar(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        input,
      );
      res.status(201).json({ data });
    }),
  );

  router.get(
    '/plantoes/:id',
    asyncRoute(async (req, res) => {
      const { id } = PlantaoIdParamSchema.parse(req.params);
      res.json({
        data: await service.buscar(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
          id,
        ),
      });
    }),
  );

  router.patch(
    '/plantoes/:id/cancelar',
    asyncRoute(async (req, res) => {
      const { id } = PlantaoIdParamSchema.parse(req.params);
      res.json({
        data: await service.cancelar(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
          id,
        ),
      });
    }),
  );

  router.post(
    '/plantoes/:id/desistir',
    asyncRoute(async (req, res) => {
      const { id } = PlantaoIdParamSchema.parse(req.params);
      const input = DesistirPlantaoBodySchema.parse(req.body);
      res.json({
        data: await service.desistir(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
          id,
          input,
        ),
      });
    }),
  );

  router.post(
    '/plantoes/:id/convidar/:profissionalId',
    asyncRoute(async (req, res) => {
      const { id, profissionalId } = ProfissionalPlantaoParamSchema.parse(req.params);
      res.json({
        data: await service.convidar(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
          id,
          profissionalId,
        ),
      });
    }),
  );

  router.post(
    '/plantoes/:id/manifestar-interesse',
    asyncRoute(async (req, res) => {
      const { id } = PlantaoIdParamSchema.parse(req.params);
      const input = ManifestarInteressePlantaoBodySchema.parse(req.body);
      const data = await service.manifestarInteresse(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        id,
        input,
      );
      res.status(201).json({ data });
    }),
  );

  router.get(
    '/plantoes/:id/interessados',
    asyncRoute(async (req, res) => {
      const { id } = PlantaoIdParamSchema.parse(req.params);
      res.json({
        data: await service.listarInteressados(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
          id,
        ),
      });
    }),
  );

  router.post(
    '/plantoes/:id/selecionar/:profissionalId',
    asyncRoute(async (req, res) => {
      const { id, profissionalId } = ProfissionalPlantaoParamSchema.parse(req.params);
      res.json({
        data: await service.selecionarProfissional(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
          id,
          profissionalId,
        ),
      });
    }),
  );

  router.post(
    '/plantoes/:id/aceitar',
    asyncRoute(async (req, res) => {
      const { id } = PlantaoIdParamSchema.parse(req.params);
      res.json({
        data: await service.aceitarConvite(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
          id,
        ),
      });
    }),
  );

  router.post(
    '/plantoes/:id/recusar',
    asyncRoute(async (req, res) => {
      const { id } = PlantaoIdParamSchema.parse(req.params);
      res.json({
        data: await service.recusarConvite(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
          id,
        ),
      });
    }),
  );

  router.post(
    '/plantoes/:id/negociar',
    asyncRoute(async (req, res) => {
      const { id } = PlantaoIdParamSchema.parse(req.params);
      const input = NegociarPlantaoBodySchema.parse(req.body);
      const data = await service.negociar(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        id,
        input,
      );
      res.status(201).json({ data });
    }),
  );

  router.get(
    '/plantoes/:id/negociacoes',
    asyncRoute(async (req, res) => {
      const { id } = PlantaoIdParamSchema.parse(req.params);
      res.json({
        data: await service.listarNegociacoes(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
          id,
        ),
      });
    }),
  );

  router.post(
    '/plantoes/:id/negociacoes/:negociacaoId/aceitar',
    asyncRoute(async (req, res) => {
      const { id, negociacaoId } = NegociacaoPlantaoParamSchema.parse(req.params);
      res.json({
        data: await service.aceitarNegociacao(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
          id,
          negociacaoId,
        ),
      });
    }),
  );

  router.post(
    '/plantoes/:id/negociacoes/:negociacaoId/recusar',
    asyncRoute(async (req, res) => {
      const { id, negociacaoId } = NegociacaoPlantaoParamSchema.parse(req.params);
      res.json({
        data: await service.recusarNegociacao(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
          id,
          negociacaoId,
        ),
      });
    }),
  );

  router.post(
    '/plantoes/:id/aceitar-risco',
    asyncRoute(async (req, res) => {
      const { id } = PlantaoIdParamSchema.parse(req.params);
      res.json({
        data: await service.aceitarRisco(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
          id,
        ),
      });
    }),
  );

  router.post(
    '/plantoes/:id/reagendamentos',
    asyncRoute(async (req, res) => {
      const { id } = PlantaoIdParamSchema.parse(req.params);
      const input = ReagendarPlantaoBodySchema.parse(req.body);
      const data = await service.solicitarReagendamento(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        id,
        input,
      );
      res.status(201).json({ data });
    }),
  );

  router.get(
    '/plantoes/:id/reagendamentos',
    asyncRoute(async (req, res) => {
      const { id } = PlantaoIdParamSchema.parse(req.params);
      res.json({
        data: await service.listarReagendamentos(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
          id,
        ),
      });
    }),
  );

  router.post(
    '/plantoes/:id/reagendamentos/:solicitacaoId/aceitar',
    asyncRoute(async (req, res) => {
      const { id, solicitacaoId } = ReagendamentoPlantaoParamSchema.parse(req.params);
      res.json({
        data: await service.aceitarReagendamento(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
          id,
          solicitacaoId,
        ),
      });
    }),
  );

  router.post(
    '/plantoes/:id/reagendamentos/:solicitacaoId/recusar',
    asyncRoute(async (req, res) => {
      const { id, solicitacaoId } = ReagendamentoPlantaoParamSchema.parse(req.params);
      res.json({
        data: await service.recusarReagendamento(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
          id,
          solicitacaoId,
        ),
      });
    }),
  );

  registerPlantoesRecorrenciaRoutes(router, service);

  return router;
}

export const plantoesRoutes = createPlantoesRoutes();
