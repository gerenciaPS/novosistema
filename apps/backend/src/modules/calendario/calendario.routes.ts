import {
  AtivarEscalaAssistenciaBodySchema,
  AtualizarObservacaoEspacoBodySchema,
  AtualizarHorarioEspacoBodySchema,
  CalendarioQuerySchema,
  CriarEscalaAssistenciaBodySchema,
  DesativarEspacoBodySchema,
  EscalaAssistenciaIdParamSchema,
  EscalarFamiliarBodySchema,
  EspacoEscalaIdParamSchema,
  PacienteIdParamSchema,
  PreferenciaValoresCalendarioSchema,
  type Usuario,
} from '@quero-cuidar/shared';
import { Router, type RequestHandler } from 'express';

import { asyncRoute } from '../../shared/utils/async-route';
import { authenticateRequest } from '../auth/auth.middleware';
import { AuthService } from '../auth/auth.service';
import { CalendarioService } from './calendario.service';
import type { CalendarioServiceContract } from './calendario.types';

export function createCalendarioRoutes(
  service: CalendarioServiceContract = new CalendarioService(),
  authenticate: RequestHandler = authenticateRequest(new AuthService()),
) {
  const router = Router();
  router.use('/pacientes/:id/calendario', authenticate);
  router.use('/pacientes/:id/escalas', authenticate);
  router.use('/calendario/espacos/:espacoId', authenticate);
  router.use('/calendario/preferencias', authenticate);
  router.get(
    '/calendario/preferencias',
    asyncRoute(async (_req, res) => {
      const data = await service.buscarPreferenciaValores(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
      );
      res.json({ data });
    }),
  );
  router.patch(
    '/calendario/preferencias',
    asyncRoute(async (req, res) => {
      const input = PreferenciaValoresCalendarioSchema.parse(req.body);
      const data = await service.atualizarPreferenciaValores(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        input,
      );
      res.json({ data });
    }),
  );
  router.get(
    '/pacientes/:id/calendario',
    asyncRoute(async (req, res) => {
      const { id } = PacienteIdParamSchema.parse(req.params);
      const query = CalendarioQuerySchema.parse(req.query);
      const data = await service.buscar(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        id,
        query,
      );
      res.json({ data });
    }),
  );
  router.post(
    '/pacientes/:id/escalas/previa',
    asyncRoute(async (req, res) => {
      const { id } = PacienteIdParamSchema.parse(req.params);
      const input = CriarEscalaAssistenciaBodySchema.parse(req.body);
      const data = await service.previsualizarEscala(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        id,
        input,
      );
      res.json({ data });
    }),
  );
  router.post(
    '/pacientes/:id/escalas',
    asyncRoute(async (req, res) => {
      const { id } = PacienteIdParamSchema.parse(req.params);
      const input = CriarEscalaAssistenciaBodySchema.parse(req.body);
      const data = await service.criarEscala(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        id,
        input,
      );
      res.status(201).json({ data });
    }),
  );
  router.get(
    '/pacientes/:id/escalas/:escalaId',
    asyncRoute(async (req, res) => {
      const { id } = PacienteIdParamSchema.parse(req.params);
      const { escalaId } = EscalaAssistenciaIdParamSchema.parse(req.params);
      const data = await service.buscarEscala(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        id,
        escalaId,
      );
      res.json({ data });
    }),
  );
  router.put(
    '/pacientes/:id/escalas/:escalaId',
    asyncRoute(async (req, res) => {
      const { id } = PacienteIdParamSchema.parse(req.params);
      const { escalaId } = EscalaAssistenciaIdParamSchema.parse(req.params);
      const input = CriarEscalaAssistenciaBodySchema.parse(req.body);
      const data = await service.atualizarEscala(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        id,
        escalaId,
        input,
      );
      res.json({ data });
    }),
  );
  router.patch(
    '/pacientes/:id/escalas/:escalaId/encerrar',
    asyncRoute(async (req, res) => {
      const { id } = PacienteIdParamSchema.parse(req.params);
      const { escalaId } = EscalaAssistenciaIdParamSchema.parse(req.params);
      const data = await service.encerrarEscala(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        id,
        escalaId,
      );
      res.json({ data });
    }),
  );
  router.patch(
    '/pacientes/:id/escalas/:escalaId/ativar',
    asyncRoute(async (req, res) => {
      const { id } = PacienteIdParamSchema.parse(req.params);
      const { escalaId } = EscalaAssistenciaIdParamSchema.parse(req.params);
      const input = AtivarEscalaAssistenciaBodySchema.parse(req.body);
      const data = await service.ativarEscala(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        id,
        escalaId,
        input,
      );
      res.json({ data });
    }),
  );
  router.delete(
    '/pacientes/:id/escalas/:escalaId',
    asyncRoute(async (req, res) => {
      const { id } = PacienteIdParamSchema.parse(req.params);
      const { escalaId } = EscalaAssistenciaIdParamSchema.parse(req.params);
      const data = await service.excluirEscala(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        id,
        escalaId,
      );
      res.json({ data });
    }),
  );
  router.patch(
    '/calendario/espacos/:espacoId/familiar',
    asyncRoute(async (req, res) => {
      const { espacoId } = EspacoEscalaIdParamSchema.parse(req.params);
      const input = EscalarFamiliarBodySchema.parse(req.body);
      const data = await service.escalarFamiliar(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        espacoId,
        input,
      );
      res.json({ data });
    }),
  );
  router.delete(
    '/calendario/espacos/:espacoId/familiar',
    asyncRoute(async (req, res) => {
      const { espacoId } = EspacoEscalaIdParamSchema.parse(req.params);
      const data = await service.removerFamiliar(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        espacoId,
      );
      res.json({ data });
    }),
  );
  router.patch(
    '/calendario/espacos/:espacoId/desativar',
    asyncRoute(async (req, res) => {
      const { espacoId } = EspacoEscalaIdParamSchema.parse(req.params);
      const input = DesativarEspacoBodySchema.parse(req.body);
      const data = await service.desativar(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        espacoId,
        input,
      );
      res.json({ data });
    }),
  );
  router.patch(
    '/calendario/espacos/:espacoId/reativar',
    asyncRoute(async (req, res) => {
      const { espacoId } = EspacoEscalaIdParamSchema.parse(req.params);
      const data = await service.reativar(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        espacoId,
      );
      res.json({ data });
    }),
  );
  router.patch(
    '/calendario/espacos/:espacoId/horario',
    asyncRoute(async (req, res) => {
      const { espacoId } = EspacoEscalaIdParamSchema.parse(req.params);
      const input = AtualizarHorarioEspacoBodySchema.parse(req.body);
      const data = await service.atualizarHorario(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        espacoId,
        input,
      );
      res.json({ data });
    }),
  );
  router.patch(
    '/calendario/espacos/:espacoId/observacao',
    asyncRoute(async (req, res) => {
      const { espacoId } = EspacoEscalaIdParamSchema.parse(req.params);
      const input = AtualizarObservacaoEspacoBodySchema.parse(req.body);
      const data = await service.atualizarObservacao(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        espacoId,
        input,
      );
      res.json({ data });
    }),
  );
  return router;
}

export const calendarioRoutes = createCalendarioRoutes();
