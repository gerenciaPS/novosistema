/* eslint-disable max-lines */
import {
  AtribuirPlantoesMensaisBodySchema,
  CancelarPlantaoMensalBodySchema,
  AtualizarCompartilhamentoGestorBodySchema,
  AtualizarPagadorEmpresaBodySchema,
  AtualizarNecessidadeEspacoBodySchema,
  AuditoriaGestaoQuerySchema,
  ConvidarGestorEscalaBodySchema,
  ConfirmarRiscoSemanalBodySchema,
  CompetenciaGestaoParamSchema,
  CriarConviteGestorBodySchema,
  CriarEspacoExtraBodySchema,
  EditarEspacoMensalBodySchema,
  CriarVinculoGestorBodySchema,
  EspacoFechamentoIdParamSchema,
  EspacoGestaoParamSchema,
  FechamentoMesQuerySchema,
  MesGestaoQuerySchema,
  PacienteGestaoParamSchema,
  PlantaoGestaoParamSchema,
  RegistrarDisponibilidadeBodySchema,
  SalvarConfiguracaoCasaBodySchema,
  SemanaGestaoQuerySchema,
  VinculoGestorIdParamSchema,
  VincularGestorPacienteBodySchema,
  type Usuario,
} from '@quero-cuidar/shared';
import { Router, type RequestHandler } from 'express';

import { asyncRoute } from '../../shared/utils/async-route';
import { authenticateRequest } from '../auth/auth.middleware';
import { AuthService } from '../auth/auth.service';
import { requireUserTypes } from '../auth/auth.authorization';
import { GestaoEscalaService } from './gestao-escala.service';
import type { GestaoEscalaServiceContract } from './gestao-escala.types';

export function createGestaoEscalaRoutes(
  service: GestaoEscalaServiceContract = new GestaoEscalaService(),
  authenticate: RequestHandler = authenticateRequest(new AuthService()),
) {
  const router = Router();
  router.use('/gestao-escalas', authenticate);

  router.get(
    '/gestao-escalas/mensal/casas',
    requireUserTypes('gestor_escala', 'admin'),
    asyncRoute(async (_req, res) => {
      const data = await service.listarCasasMensais(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
      );
      res.json({ data });
    }),
  );

  router.put(
    '/gestao-escalas/mensal/casas/:pacienteId/configuracao',
    requireUserTypes('gestor_escala', 'admin'),
    asyncRoute(async (req, res) => {
      const { pacienteId } = PacienteGestaoParamSchema.parse(req.params);
      const data = await service.salvarConfiguracaoCasa(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        pacienteId,
        SalvarConfiguracaoCasaBodySchema.parse(req.body),
      );
      res.json({ data });
    }),
  );

  router.post(
    '/gestao-escalas/mensal/casas/:pacienteId/competencias',
    requireUserTypes('gestor_escala', 'admin'),
    asyncRoute(async (req, res) => {
      const { pacienteId } = PacienteGestaoParamSchema.parse(req.params);
      const { mes } = MesGestaoQuerySchema.parse(req.body);
      const data = await service.gerarCompetencia(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        pacienteId,
        mes,
      );
      res.status(201).json({ data });
    }),
  );

  router.get(
    '/gestao-escalas/mensal/casas/:pacienteId/espacos',
    requireUserTypes('gestor_escala', 'admin'),
    asyncRoute(async (req, res) => {
      const { pacienteId } = PacienteGestaoParamSchema.parse(req.params);
      const { mes } = MesGestaoQuerySchema.parse(req.query);
      const data = await service.listarEspacosMensais(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        pacienteId,
        mes,
      );
      res.json({ data });
    }),
  );

  router.post(
    '/gestao-escalas/mensal/competencias/:competenciaId/publicar',
    requireUserTypes('gestor_escala', 'admin'),
    asyncRoute(async (req, res) => {
      const { competenciaId } = CompetenciaGestaoParamSchema.parse(req.params);
      const data = await service.publicarCompetencia(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        competenciaId,
      );
      res.json({ data });
    }),
  );

  router.post(
    '/gestao-escalas/mensal/competencias/:competenciaId/extras',
    requireUserTypes('gestor_escala', 'admin'),
    asyncRoute(async (req, res) => {
      const { competenciaId } = CompetenciaGestaoParamSchema.parse(req.params);
      const data = await service.criarEspacoExtra(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        competenciaId,
        CriarEspacoExtraBodySchema.parse(req.body),
      );
      res.status(201).json({ data });
    }),
  );

  router.post(
    '/gestao-escalas/mensal/atribuicoes',
    requireUserTypes('gestor_escala', 'admin'),
    asyncRoute(async (req, res) => {
      const data = await service.atribuirPlantoesMensais(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        AtribuirPlantoesMensaisBodySchema.parse(req.body),
      );
      res.status(201).json({ data });
    }),
  );

  router.patch(
    '/gestao-escalas/mensal/espacos/:espacoId',
    requireUserTypes('gestor_escala', 'admin'),
    asyncRoute(async (req, res) => {
      const { espacoId } = EspacoGestaoParamSchema.parse(req.params);
      const data = await service.editarEspacoMensal(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        espacoId,
        EditarEspacoMensalBodySchema.parse(req.body),
      );
      res.json({ data });
    }),
  );

  router.get(
    '/gestao-escalas/mensal/espacos/:espacoId/historico',
    requireUserTypes('gestor_escala', 'admin'),
    asyncRoute(async (req, res) => {
      const { espacoId } = EspacoGestaoParamSchema.parse(req.params);
      const data = await service.listarHistoricoEspaco(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        espacoId,
      );
      res.json({ data });
    }),
  );

  router.post(
    '/gestao-escalas/mensal/plantoes/:plantaoId/cancelar',
    requireUserTypes('gestor_escala', 'admin'),
    asyncRoute(async (req, res) => {
      const { plantaoId } = PlantaoGestaoParamSchema.parse(req.params);
      const data = await service.cancelarPlantaoMensal(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        plantaoId,
        CancelarPlantaoMensalBodySchema.parse(req.body),
      );
      res.json({ data });
    }),
  );

  router.post(
    '/gestao-escalas/mensal/vinculos-paciente',
    requireUserTypes('admin'),
    asyncRoute(async (req, res) => {
      const data = await service.vincularGestorPaciente(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        VincularGestorPacienteBodySchema.parse(req.body),
      );
      res.status(201).json({ data });
    }),
  );

  router.post(
    '/gestao-escalas/gestores/convidar',
    requireUserTypes('admin'),
    asyncRoute(async (req, res) => {
      const data = await service.convidarGestor(
        res.locals.usuario as Usuario,
        ConvidarGestorEscalaBodySchema.parse(req.body),
      );
      res.status(201).json({ data });
    }),
  );

  router.get(
    '/gestao-escalas/auditoria',
    requireUserTypes('gestor_escala', 'admin'),
    asyncRoute(async (req, res) => {
      const data = await service.listarAuditoria(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        AuditoriaGestaoQuerySchema.parse(req.query),
      );
      res.json({ data });
    }),
  );

  router.get(
    '/gestao-escalas/vinculos',
    asyncRoute(async (_req, res) => {
      const data = await service.listarVinculos(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
      );
      res.json({ data });
    }),
  );

  router.get(
    '/gestao-escalas/fechamento',
    requireUserTypes('gestor_escala', 'admin'),
    asyncRoute(async (req, res) => {
      const data = await service.buscarFechamentoMes(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        FechamentoMesQuerySchema.parse(req.query),
      );
      res.json({ data });
    }),
  );

  router.patch(
    '/gestao-escalas/fechamento/:espacoId/necessidade',
    requireUserTypes('gestor_escala', 'admin'),
    asyncRoute(async (req, res) => {
      const { espacoId } = EspacoFechamentoIdParamSchema.parse(req.params);
      const { necessario } = AtualizarNecessidadeEspacoBodySchema.parse(req.body);
      const data = await service.atualizarNecessidade(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        espacoId,
        necessario,
      );
      res.json({ data });
    }),
  );

  router.post(
    '/gestao-escalas/disponibilidades',
    requireUserTypes('gestor_escala', 'admin'),
    asyncRoute(async (req, res) => {
      const data = await service.registrarDisponibilidade(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        RegistrarDisponibilidadeBodySchema.parse(req.body),
      );
      res.status(201).json({ data });
    }),
  );

  router.get(
    '/gestao-escalas/semana',
    requireUserTypes('gestor_escala', 'admin'),
    asyncRoute(async (req, res) => {
      const data = await service.buscarSemana(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        SemanaGestaoQuerySchema.parse(req.query),
      );
      res.json({ data });
    }),
  );

  router.post(
    '/gestao-escalas/convites',
    requireUserTypes('gestor_escala', 'admin'),
    asyncRoute(async (req, res) => {
      const data = await service.criarConvite(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        CriarConviteGestorBodySchema.parse(req.body),
      );
      res.status(201).json({ data });
    }),
  );

  router.post(
    '/gestao-escalas/riscos/confirmar',
    requireUserTypes('familia', 'gestor_escala', 'admin'),
    asyncRoute(async (req, res) => {
      const { plantaoId } = ConfirmarRiscoSemanalBodySchema.parse(req.body);
      const data = await service.confirmarRiscoSemanal(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        plantaoId,
      );
      res.status(201).json({ data });
    }),
  );

  router.get(
    '/gestao-escalas/pagadores',
    asyncRoute(async (_req, res) => {
      const data = await service.listarPagadores(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
      );
      res.json({ data });
    }),
  );

  router.patch(
    '/gestao-escalas/pagadores/empresa',
    requireUserTypes('admin'),
    asyncRoute(async (req, res) => {
      const data = await service.atualizarPagadorEmpresa(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        AtualizarPagadorEmpresaBodySchema.parse(req.body),
      );
      res.json({ data });
    }),
  );

  router.post(
    '/gestao-escalas/vinculos',
    asyncRoute(async (req, res) => {
      const data = await service.criarVinculo(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        CriarVinculoGestorBodySchema.parse(req.body),
      );
      res.status(201).json({ data });
    }),
  );

  router.patch(
    '/gestao-escalas/vinculos/:vinculoId/compartilhamento',
    asyncRoute(async (req, res) => {
      const { vinculoId } = VinculoGestorIdParamSchema.parse(req.params);
      const data = await service.atualizarCompartilhamento(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        vinculoId,
        AtualizarCompartilhamentoGestorBodySchema.parse(req.body),
      );
      res.json({ data });
    }),
  );

  router.delete(
    '/gestao-escalas/vinculos/:vinculoId',
    asyncRoute(async (req, res) => {
      const { vinculoId } = VinculoGestorIdParamSchema.parse(req.params);
      await service.revogarVinculo(
        res.locals.usuario as Usuario,
        res.locals.accessToken as string,
        vinculoId,
      );
      res.status(204).send();
    }),
  );
  return router;
}

export const gestaoEscalaRoutes = createGestaoEscalaRoutes();
