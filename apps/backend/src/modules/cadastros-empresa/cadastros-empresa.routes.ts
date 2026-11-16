import {
  CadastroEmpresaIdParamSchema,
  ClienteAssistidoEmpresaInputSchema,
  FamiliaEmpresaInputSchema,
  ListarCadastrosEmpresaQuerySchema,
  type Usuario,
} from '@quero-cuidar/shared';
import { Router, type RequestHandler } from 'express';

import { asyncRoute } from '../../shared/utils/async-route';
import { authenticateRequest } from '../auth/auth.middleware';
import { requireUserTypes } from '../auth/auth.authorization';
import { AuthService } from '../auth/auth.service';
import { CadastrosEmpresaService } from './cadastros-empresa.service';
import type { CadastrosEmpresaServiceContract } from './cadastros-empresa.types';

export function createCadastrosEmpresaRoutes(
  service: CadastrosEmpresaServiceContract = new CadastrosEmpresaService(),
  authenticate: RequestHandler = authenticateRequest(new AuthService()),
) {
  const router = Router();
  router.use('/cadastros-empresa', authenticate, requireUserTypes('gestor_escala', 'admin'));

  router.get(
    '/cadastros-empresa/familias',
    asyncRoute(async (req, res) => {
      const data = await service.listarFamilias(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        ListarCadastrosEmpresaQuerySchema.parse(req.query),
      );
      res.json({ data });
    }),
  );
  router.post(
    '/cadastros-empresa/familias',
    asyncRoute(async (req, res) => {
      const data = await service.salvarFamilia(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        null,
        FamiliaEmpresaInputSchema.parse(req.body),
      );
      res.status(201).json({ data });
    }),
  );
  router.patch(
    '/cadastros-empresa/familias/:id',
    asyncRoute(async (req, res) => {
      const { id } = CadastroEmpresaIdParamSchema.parse(req.params);
      const data = await service.salvarFamilia(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        id,
        FamiliaEmpresaInputSchema.parse(req.body),
      );
      res.json({ data });
    }),
  );

  router.get(
    '/cadastros-empresa/clientes',
    asyncRoute(async (req, res) => {
      const data = await service.listarClientes(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        ListarCadastrosEmpresaQuerySchema.parse(req.query),
      );
      res.json({ data });
    }),
  );
  router.post(
    '/cadastros-empresa/clientes',
    asyncRoute(async (req, res) => {
      const data = await service.salvarCliente(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        null,
        ClienteAssistidoEmpresaInputSchema.parse(req.body),
      );
      res.status(201).json({ data });
    }),
  );
  router.patch(
    '/cadastros-empresa/clientes/:id',
    asyncRoute(async (req, res) => {
      const { id } = CadastroEmpresaIdParamSchema.parse(req.params);
      const data = await service.salvarCliente(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        id,
        ClienteAssistidoEmpresaInputSchema.parse(req.body),
      );
      res.json({ data });
    }),
  );

  return router;
}

export const cadastrosEmpresaRoutes = createCadastrosEmpresaRoutes();
