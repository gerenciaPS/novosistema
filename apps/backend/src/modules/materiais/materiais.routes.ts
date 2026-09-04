import {
  AtualizarMaterialBodySchema,
  ConsumirMaterialBodySchema,
  ConfirmarFotoMaterialBodySchema,
  CriarMaterialBodySchema,
  FinanceiroQuerySchema,
  MaterialIdParamSchema,
  MaterialPacienteParamSchema,
  SolicitarFotoMaterialBodySchema,
  type Usuario,
} from '@quero-cuidar/shared';
import { Router, type RequestHandler } from 'express';

import { asyncRoute } from '../../shared/utils/async-route';
import { authenticateRequest } from '../auth/auth.middleware';
import { AuthService } from '../auth/auth.service';
import { MateriaisService } from './materiais.service';
import type { MateriaisServiceContract } from './materiais.types';

export function createMateriaisRoutes(
  service: MateriaisServiceContract = new MateriaisService(),
  authenticate: RequestHandler = authenticateRequest(new AuthService()),
) {
  const router = Router();
  router.use(['/pacientes', '/materiais'], authenticate);
  router.get(
    '/pacientes/:id/materiais',
    asyncRoute(async (req, res) => {
      const { id } = MaterialPacienteParamSchema.parse(req.params);
      res.json({
        data: await service.listar(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
          id,
        ),
      });
    }),
  );
  router.post(
    '/pacientes/:id/materiais',
    asyncRoute(async (req, res) => {
      const { id } = MaterialPacienteParamSchema.parse(req.params);
      const data = await service.criar(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        id,
        CriarMaterialBodySchema.parse(req.body),
      );
      res.status(201).json({ data });
    }),
  );
  router.get(
    '/pacientes/:id/materiais/relatorio',
    asyncRoute(async (req, res) => {
      const { id } = MaterialPacienteParamSchema.parse(req.params);
      const { mes } = FinanceiroQuerySchema.parse(req.query);
      res.json({
        data: await service.relatorio(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
          id,
          mes,
        ),
      });
    }),
  );
  router.get(
    '/pacientes/:id/alertas-materiais',
    asyncRoute(async (req, res) => {
      const { id } = MaterialPacienteParamSchema.parse(req.params);
      res.json({
        data: await service.listarAlertas(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
          id,
        ),
      });
    }),
  );
  router.patch(
    '/materiais/:id',
    asyncRoute(async (req, res) => {
      const { id } = MaterialIdParamSchema.parse(req.params);
      res.json({
        data: await service.atualizar(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
          id,
          AtualizarMaterialBodySchema.parse(req.body),
        ),
      });
    }),
  );
  router.post(
    '/materiais/:id/foto/upload-url',
    asyncRoute(async (req, res) => {
      const { id } = MaterialIdParamSchema.parse(req.params);
      const input = SolicitarFotoMaterialBodySchema.parse(req.body);
      res.json({
        data: await service.solicitarUploadFoto(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
          id,
          input,
        ),
      });
    }),
  );
  router.post(
    '/materiais/:id/foto/confirmar',
    asyncRoute(async (req, res) => {
      const { id } = MaterialIdParamSchema.parse(req.params);
      const input = ConfirmarFotoMaterialBodySchema.parse(req.body);
      res.json({
        data: await service.confirmarFoto(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
          id,
          input,
        ),
      });
    }),
  );
  router.delete(
    '/materiais/:id/foto',
    asyncRoute(async (req, res) => {
      const { id } = MaterialIdParamSchema.parse(req.params);
      res.json({
        data: await service.removerFoto(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
          id,
        ),
      });
    }),
  );
  router.delete(
    '/materiais/:id',
    asyncRoute(async (req, res) => {
      const { id } = MaterialIdParamSchema.parse(req.params);
      await service.excluir(res.locals.usuario as Usuario, res.locals.accessToken as string, id);
      res.status(204).send();
    }),
  );
  router.post(
    '/materiais/:id/consumir',
    asyncRoute(async (req, res) => {
      const { id } = MaterialIdParamSchema.parse(req.params);
      const data = await service.consumir(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        id,
        ConsumirMaterialBodySchema.parse(req.body),
      );
      res.status(201).json({ data });
    }),
  );
  return router;
}

export const materiaisRoutes = createMateriaisRoutes();
