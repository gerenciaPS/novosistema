import {
  AtualizarPacienteBodySchema,
  CriarPacienteBodySchema,
  ConfirmarFotoPacienteBodySchema,
  CriarMedicaoPacienteBodySchema,
  MedicaoPacienteIdParamSchema,
  PacienteIdParamSchema,
  SolicitarFotoPacienteBodySchema,
  SolicitarTransferenciaPacienteBodySchema,
  TransferenciaPacienteIdParamSchema,
  ResponderTransferenciaPacienteBodySchema,
  type Usuario,
} from '@quero-cuidar/shared';
import { Router, type RequestHandler } from 'express';

import { asyncRoute } from '../../shared/utils/async-route';
import { AuthService } from '../auth/auth.service';
import { authenticateRequest } from '../auth/auth.middleware';
import { PacientesService } from './pacientes.service';
import type { PacientesServiceContract } from './pacientes.types';

export function createPacientesRoutes(
  service: PacientesServiceContract = new PacientesService(),
  authenticate: RequestHandler = authenticateRequest(new AuthService()),
) {
  const router = Router();
  router.use(['/pacientes', '/pacientes-transferencias'], authenticate);

  router.get(
    '/pacientes',
    asyncRoute(async (_req, res) => {
      res.json({
        data: await service.listar(res.locals.usuario as Usuario, res.locals.accessToken as string),
      });
    }),
  );

  router.post(
    '/pacientes',
    asyncRoute(async (req, res) => {
      const input = CriarPacienteBodySchema.parse(req.body);
      const data = await service.criar(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        input,
      );
      res.status(201).json({ data });
    }),
  );

  router.get(
    '/pacientes-transferencias',
    asyncRoute(async (_req, res) => {
      res.json({
        data: await service.listarTransferencias(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
        ),
      });
    }),
  );

  router.post(
    '/pacientes/:id/transferencias',
    asyncRoute(async (req, res) => {
      const { id } = PacienteIdParamSchema.parse(req.params);
      const input = SolicitarTransferenciaPacienteBodySchema.parse(req.body);
      const data = await service.solicitarTransferencia(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        id,
        input,
      );
      res.status(201).json({ data });
    }),
  );

  router.post(
    '/pacientes-transferencias/:transferenciaId/responder',
    asyncRoute(async (req, res) => {
      const { transferenciaId } = TransferenciaPacienteIdParamSchema.parse(req.params);
      const { aceitar } = ResponderTransferenciaPacienteBodySchema.parse(req.body);
      res.json({
        data: await service.responderTransferencia(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
          transferenciaId,
          aceitar,
        ),
      });
    }),
  );

  router.post(
    '/pacientes-transferencias/:transferenciaId/cancelar',
    asyncRoute(async (req, res) => {
      const { transferenciaId } = TransferenciaPacienteIdParamSchema.parse(req.params);
      res.json({
        data: await service.cancelarTransferencia(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
          transferenciaId,
        ),
      });
    }),
  );

  router.get(
    '/pacientes/:id',
    asyncRoute(async (req, res) => {
      const { id } = PacienteIdParamSchema.parse(req.params);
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
    '/pacientes/:id',
    asyncRoute(async (req, res) => {
      const { id } = PacienteIdParamSchema.parse(req.params);
      const input = AtualizarPacienteBodySchema.parse(req.body);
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

  router.post(
    '/pacientes/:id/foto/upload-url',
    asyncRoute(async (req, res) => {
      const { id } = PacienteIdParamSchema.parse(req.params);
      const input = SolicitarFotoPacienteBodySchema.parse(req.body);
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
    '/pacientes/:id/foto/confirmar',
    asyncRoute(async (req, res) => {
      const { id } = PacienteIdParamSchema.parse(req.params);
      const input = ConfirmarFotoPacienteBodySchema.parse(req.body);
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
    '/pacientes/:id/foto',
    asyncRoute(async (req, res) => {
      const { id } = PacienteIdParamSchema.parse(req.params);
      res.json({
        data: await service.removerFoto(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
          id,
        ),
      });
    }),
  );

  router.get(
    '/pacientes/:id/medicoes',
    asyncRoute(async (req, res) => {
      const { id } = PacienteIdParamSchema.parse(req.params);
      res.json({
        data: await service.listarMedicoes(
          res.locals.usuario as Usuario,
          res.locals.accessToken as string,
          id,
        ),
      });
    }),
  );

  router.post(
    '/pacientes/:id/medicoes',
    asyncRoute(async (req, res) => {
      const { id } = PacienteIdParamSchema.parse(req.params);
      const input = CriarMedicaoPacienteBodySchema.parse(req.body);
      const data = await service.criarMedicao(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        id,
        input,
      );
      res.status(201).json({ data });
    }),
  );

  router.delete(
    '/pacientes/:id/medicoes/:medicaoId',
    asyncRoute(async (req, res) => {
      const { id } = PacienteIdParamSchema.parse(req.params);
      const { medicaoId } = MedicaoPacienteIdParamSchema.parse(req.params);
      await service.excluirMedicao(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        id,
        medicaoId,
      );
      res.status(204).send();
    }),
  );

  router.delete(
    '/pacientes/:id',
    asyncRoute(async (req, res) => {
      const { id } = PacienteIdParamSchema.parse(req.params);
      await service.excluir(res.locals.usuario as Usuario, res.locals.accessToken as string, id);
      res.status(204).send();
    }),
  );

  return router;
}

export const pacientesRoutes = createPacientesRoutes();
