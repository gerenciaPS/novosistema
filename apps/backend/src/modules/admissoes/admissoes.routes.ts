import {
  ConfirmarUploadEntrevistaBodySchema,
  EntrevistaAdmissaoIdParamSchema,
  FinalizarEntrevistaAdmissaoBodySchema,
  ListarProfissionaisEmpresaQuerySchema,
  SalvarEntrevistaAdmissaoBodySchema,
  SolicitarUploadEntrevistaBodySchema,
  type Usuario,
} from '@quero-cuidar/shared';
import { Router, type RequestHandler } from 'express';

import { asyncRoute } from '../../shared/utils/async-route';
import { authenticateRequest } from '../auth/auth.middleware';
import { AuthService } from '../auth/auth.service';
import { requireUserTypes } from '../auth/auth.authorization';
import { AdmissoesService } from './admissoes.service';
import type { AdmissoesServiceContract } from './admissoes.types';

export function createAdmissoesRoutes(
  service: AdmissoesServiceContract = new AdmissoesService(),
  authenticate: RequestHandler = authenticateRequest(new AuthService()),
) {
  const router = Router();
  router.use('/admissoes', authenticate, requireUserTypes('gestor_escala', 'admin'));

  router.get(
    '/admissoes/acesso',
    asyncRoute(async (_req, res) => {
      res.json({
        data: await service.verificarAcesso(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
        ),
      });
    }),
  );
  router.get(
    '/admissoes/entrevistadores',
    asyncRoute(async (_req, res) => {
      res.json({
        data: await service.listarEntrevistadores(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
        ),
      });
    }),
  );
  router.get(
    '/admissoes/profissionais',
    asyncRoute(async (req, res) => {
      res.json({
        data: await service.listarProfissionais(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
          ListarProfissionaisEmpresaQuerySchema.parse(req.query),
        ),
      });
    }),
  );
  router.post(
    '/admissoes/entrevistas',
    asyncRoute(async (req, res) => {
      const data = await service.salvarEntrevista(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        null,
        SalvarEntrevistaAdmissaoBodySchema.parse(req.body),
        false,
      );
      res.status(201).json({ data });
    }),
  );
  router.get(
    '/admissoes/entrevistas/:entrevistaId',
    asyncRoute(async (req, res) => {
      const { entrevistaId } = EntrevistaAdmissaoIdParamSchema.parse(req.params);
      res.json({
        data: await service.obterEntrevista(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
          entrevistaId,
        ),
      });
    }),
  );
  router.patch(
    '/admissoes/entrevistas/:entrevistaId',
    asyncRoute(async (req, res) => {
      const { entrevistaId } = EntrevistaAdmissaoIdParamSchema.parse(req.params);
      res.json({
        data: await service.salvarEntrevista(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
          entrevistaId,
          SalvarEntrevistaAdmissaoBodySchema.parse(req.body),
          false,
        ),
      });
    }),
  );
  router.post(
    '/admissoes/entrevistas/:entrevistaId/finalizar',
    asyncRoute(async (req, res) => {
      const { entrevistaId } = EntrevistaAdmissaoIdParamSchema.parse(req.params);
      res.json({
        data: await service.salvarEntrevista(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
          entrevistaId,
          FinalizarEntrevistaAdmissaoBodySchema.parse(req.body),
          true,
        ),
      });
    }),
  );
  router.post(
    '/admissoes/entrevistas/:entrevistaId/upload-url',
    asyncRoute(async (req, res) => {
      const { entrevistaId } = EntrevistaAdmissaoIdParamSchema.parse(req.params);
      res.json({
        data: await service.solicitarUpload(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
          entrevistaId,
          SolicitarUploadEntrevistaBodySchema.parse(req.body),
        ),
      });
    }),
  );
  router.post(
    '/admissoes/entrevistas/:entrevistaId/anexos',
    asyncRoute(async (req, res) => {
      const { entrevistaId } = EntrevistaAdmissaoIdParamSchema.parse(req.params);
      res.status(201).json({
        data: await service.confirmarUpload(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
          entrevistaId,
          ConfirmarUploadEntrevistaBodySchema.parse(req.body),
        ),
      });
    }),
  );
  return router;
}

export const admissoesRoutes = createAdmissoesRoutes();
