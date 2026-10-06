import {
  CepParamSchema,
  SalvarPerfilFamiliaBodySchema,
  SalvarPerfilProfissionalBodySchema,
  SolicitarUploadPerfilBodySchema,
  ConfirmarUploadPerfilBodySchema,
  DocumentoIdParamSchema,
  RevisarDocumentoProfissionalBodySchema,
  type Usuario,
} from '@quero-cuidar/shared';
import { Router, type RequestHandler } from 'express';

import { AuthService } from '../auth/auth.service';
import { authenticateRequest } from '../auth/auth.middleware';
import { asyncRoute } from '../../shared/utils/async-route';
import { PerfilService } from './perfil.service';
import type { PerfilServiceContract } from './perfil.types';

export function createPerfilRoutes(
  perfilService: PerfilServiceContract = new PerfilService(),
  authenticate: RequestHandler = authenticateRequest(new AuthService()),
) {
  const router = Router();
  router.use('/perfil', authenticate);

  router.get('/perfil/status', (_req, res) => {
    res.json({ data: perfilService.getStatus(res.locals.usuario as Usuario) });
  });

  router.get(
    '/perfil/cep/:cep',
    asyncRoute(async (req, res) => {
      const { cep } = CepParamSchema.parse(req.params);
      res.json({ data: await perfilService.buscarCep(cep) });
    }),
  );

  router.get(
    '/perfil',
    asyncRoute(async (_req, res) => {
      res.json({
        data: await perfilService.getPerfil(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
        ),
      });
    }),
  );

  router.post(
    '/perfil/familia',
    asyncRoute(async (req, res) => {
      const input = SalvarPerfilFamiliaBodySchema.parse(req.body);
      const data = await perfilService.salvarFamilia(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        input,
      );
      res.json({ data });
    }),
  );

  router.get(
    '/perfil/verificacoes',
    asyncRoute(async (_req, res) => {
      const data = await perfilService.listarVerificacoes(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
      );
      res.json({ data });
    }),
  );

  router.post(
    '/perfil/verificacoes/:documentoId/revisar',
    asyncRoute(async (req, res) => {
      const { documentoId } = DocumentoIdParamSchema.parse(req.params);
      const input = RevisarDocumentoProfissionalBodySchema.parse(req.body);
      const data = await perfilService.revisarDocumento(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        documentoId,
        input,
      );
      res.json({ data });
    }),
  );

  router.post(
    '/perfil/profissional',
    asyncRoute(async (req, res) => {
      const input = SalvarPerfilProfissionalBodySchema.parse(req.body);
      const data = await perfilService.salvarProfissional(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        input,
      );
      res.json({ data });
    }),
  );

  router.post(
    '/perfil/midias/upload-url',
    asyncRoute(async (req, res) => {
      const input = SolicitarUploadPerfilBodySchema.parse(req.body);
      const data = await perfilService.solicitarUpload(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        input,
      );
      res.json({ data });
    }),
  );

  router.post(
    '/perfil/midias/confirmar',
    asyncRoute(async (req, res) => {
      const input = ConfirmarUploadPerfilBodySchema.parse(req.body);
      const data = await perfilService.confirmarUpload(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        input,
      );
      res.json({ data });
    }),
  );

  return router;
}

export const perfilRoutes = createPerfilRoutes();
