import {
  AtualizarProntuarioCompletoBodySchema,
  AnexoProntuarioIdParamSchema,
  ConfirmarAnexoProntuarioBodySchema,
  PlantaoIdParamSchema,
  ProntuarioIdParamSchema,
  SolicitarAnexoProntuarioBodySchema,
  SalvarTemplateProntuarioBodySchema,
  type Usuario,
} from '@quero-cuidar/shared';
import { Router, type RequestHandler } from 'express';

import { asyncRoute } from '../../shared/utils/async-route';
import { AuthService } from '../auth/auth.service';
import { authenticateRequest } from '../auth/auth.middleware';
import { ProntuariosService } from './prontuarios.service';
import type { ProntuariosServiceContract } from './prontuarios.types';

export function createProntuariosRoutes(
  service: ProntuariosServiceContract = new ProntuariosService(),
  authenticate: RequestHandler = authenticateRequest(new AuthService()),
) {
  const router = Router();
  router.use(['/plantoes', '/prontuarios', '/pacientes'], authenticate);
  router.get(
    '/plantoes/:id/prontuario',
    asyncRoute(async (req, res) => {
      const { id } = PlantaoIdParamSchema.parse(req.params);
      res.json({
        data: await service.buscarPorPlantao(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
          id,
        ),
      });
    }),
  );
  router.put(
    '/plantoes/:id/prontuario',
    asyncRoute(async (req, res) => {
      const { id } = PlantaoIdParamSchema.parse(req.params);
      const input = AtualizarProntuarioCompletoBodySchema.parse(req.body);
      res.json({
        data: await service.atualizar(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
          id,
          input,
        ),
      });
    }),
  );
  router.get(
    '/prontuarios/:id/anexos',
    asyncRoute(async (req, res) => {
      const { id } = ProntuarioIdParamSchema.parse(req.params);
      res.json({
        data: await service.listarAnexos(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
          id,
        ),
      });
    }),
  );
  router.post(
    '/prontuarios/:id/anexos/upload-url',
    asyncRoute(async (req, res) => {
      const { id } = ProntuarioIdParamSchema.parse(req.params);
      const input = SolicitarAnexoProntuarioBodySchema.parse(req.body);
      res.json({
        data: await service.solicitarUploadAnexo(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
          id,
          input,
        ),
      });
    }),
  );
  router.post(
    '/prontuarios/:id/anexos/confirmar',
    asyncRoute(async (req, res) => {
      const { id } = ProntuarioIdParamSchema.parse(req.params);
      const input = ConfirmarAnexoProntuarioBodySchema.parse(req.body);
      const data = await service.confirmarAnexo(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        id,
        input,
      );
      res.status(201).json({ data });
    }),
  );
  router.delete(
    '/prontuarios/:id/anexos/:anexoId',
    asyncRoute(async (req, res) => {
      const { id } = ProntuarioIdParamSchema.parse(req.params);
      const { anexoId } = AnexoProntuarioIdParamSchema.parse(req.params);
      await service.removerAnexo(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        id,
        anexoId,
      );
      res.status(204).send();
    }),
  );
  router.get(
    '/prontuarios/:id',
    asyncRoute(async (req, res) => {
      const { id } = ProntuarioIdParamSchema.parse(req.params);
      res.json({
        data: await service.buscarPorId(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
          id,
        ),
      });
    }),
  );
  router.get(
    '/pacientes/:id/prontuarios',
    asyncRoute(async (req, res) => {
      const { id } = ProntuarioIdParamSchema.parse(req.params);
      res.json({
        data: await service.listarHistorico(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
          id,
        ),
      });
    }),
  );
  router.get(
    '/pacientes/:id/template-prontuario',
    asyncRoute(async (req, res) => {
      const { id } = ProntuarioIdParamSchema.parse(req.params);
      res.json({
        data: await service.buscarTemplate(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
          id,
        ),
      });
    }),
  );
  router.put(
    '/pacientes/:id/template-prontuario',
    asyncRoute(async (req, res) => {
      const { id } = ProntuarioIdParamSchema.parse(req.params);
      const input = SalvarTemplateProntuarioBodySchema.parse(req.body);
      res.json({
        data: await service.salvarTemplate(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
          id,
          input,
        ),
      });
    }),
  );
  router.delete(
    '/pacientes/:id/template-prontuario',
    asyncRoute(async (req, res) => {
      const { id } = ProntuarioIdParamSchema.parse(req.params);
      await service.removerTemplate(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        id,
      );
      res.status(204).send();
    }),
  );
  return router;
}

export const prontuariosRoutes = createProntuariosRoutes();
