import {
  AcessoExternoCredenciaisBodySchema,
  AcessoExternoIdParamSchema,
  AtualizarPreferenciasNotificacaoBodySchema,
  ContatoExternoIdParamSchema,
  CriarAcessoExternoBodySchema,
  CriarContatoExternoBodySchema,
  NotificacaoIdParamSchema,
  NotificacoesQuerySchema,
  OrientacaoExternaBodySchema,
  WebPushSubscriptionBodySchema,
  type Usuario,
} from '@quero-cuidar/shared';
import { Router, type RequestHandler } from 'express';

import { asyncRoute } from '../../shared/utils/async-route';
import { externalAccessRateLimit } from '../../shared/middlewares/rate-limit';
import { authenticateRequest } from '../auth/auth.middleware';
import { AuthService } from '../auth/auth.service';
import { NotificacoesService } from './notificacoes.service';
import type { NotificacoesServiceContract } from './notificacoes.types';

export function createNotificacoesRoutes(
  service: NotificacoesServiceContract = new NotificacoesService(),
  authenticate: RequestHandler = authenticateRequest(new AuthService()),
) {
  const router = Router();
  router.use(
    [
      '/notificacoes',
      '/preferencias-notificacao',
      '/contatos-externos',
      '/web-push',
      '/acessos-externos',
    ],
    authenticate,
  );

  router.get(
    '/notificacoes',
    asyncRoute(async (req, res) => {
      const { lida } = NotificacoesQuerySchema.parse(req.query);
      res.json({
        data: await service.listar(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
          lida,
        ),
      });
    }),
  );
  router.patch(
    '/notificacoes/marcar-todas-lidas',
    asyncRoute(async (_req, res) => {
      await service.marcarTodasLidas(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
      );
      res.status(204).send();
    }),
  );
  router.patch(
    '/notificacoes/:id/marcar-lida',
    asyncRoute(async (req, res) => {
      const { id } = NotificacaoIdParamSchema.parse(req.params);
      await service.marcarLida(res.locals.usuario as Usuario, res.locals.accessToken as string, id);
      res.status(204).send();
    }),
  );
  router.get(
    '/preferencias-notificacao',
    asyncRoute(async (_req, res) => {
      res.json({
        data: await service.obterPreferencias(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
        ),
      });
    }),
  );
  router.put(
    '/preferencias-notificacao',
    asyncRoute(async (req, res) => {
      res.json({
        data: await service.atualizarPreferencias(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
          AtualizarPreferenciasNotificacaoBodySchema.parse(req.body),
        ),
      });
    }),
  );
  router.get(
    '/contatos-externos',
    asyncRoute(async (_req, res) => {
      res.json({
        data: await service.listarContatos(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
        ),
      });
    }),
  );
  router.post(
    '/contatos-externos',
    asyncRoute(async (req, res) => {
      const data = await service.criarContato(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        CriarContatoExternoBodySchema.parse(req.body),
      );
      res.status(201).json({ data });
    }),
  );
  router.delete(
    '/contatos-externos/:id',
    asyncRoute(async (req, res) => {
      const { id } = ContatoExternoIdParamSchema.parse(req.params);
      await service.excluirContato(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        id,
      );
      res.status(204).send();
    }),
  );
  router.post(
    '/web-push/inscrever',
    asyncRoute(async (req, res) => {
      const data = await service.inscreverPush(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        WebPushSubscriptionBodySchema.parse(req.body),
      );
      res.status(201).json({ data });
    }),
  );
  router.get(
    '/acessos-externos',
    asyncRoute(async (_req, res) => {
      res.json({
        data: await service.listarAcessos(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
        ),
      });
    }),
  );
  router.post(
    '/acessos-externos',
    asyncRoute(async (req, res) => {
      const data = await service.criarAcesso(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        CriarAcessoExternoBodySchema.parse(req.body),
      );
      res.status(201).json({ data });
    }),
  );
  router.patch(
    '/acessos-externos/:id/revogar',
    asyncRoute(async (req, res) => {
      const { id } = AcessoExternoIdParamSchema.parse(req.params);
      await service.revogarAcesso(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        id,
      );
      res.status(204).send();
    }),
  );
  router.post(
    '/acesso-externo/abrir',
    externalAccessRateLimit,
    asyncRoute(async (req, res) => {
      res.json({
        data: await service.acessarExterno(AcessoExternoCredenciaisBodySchema.parse(req.body)),
      });
    }),
  );
  router.post(
    '/acesso-externo/orientacoes',
    externalAccessRateLimit,
    asyncRoute(async (req, res) => {
      const data = await service.orientarExterno(OrientacaoExternaBodySchema.parse(req.body));
      res.status(201).json({ data });
    }),
  );
  return router;
}

export const notificacoesRoutes = createNotificacoesRoutes();
