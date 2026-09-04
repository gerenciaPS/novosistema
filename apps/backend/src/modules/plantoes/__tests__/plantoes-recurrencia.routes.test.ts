import type { SeriePlantao, Usuario } from '@quero-cuidar/shared';
import express, { type RequestHandler } from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { errorHandler } from '../../../shared/middlewares/error-handler';
import { createPlantoesRoutes } from '../plantoes.routes';
import type { PlantoesServiceContract } from '../plantoes.types';

const familia: Usuario = {
  id: 'd7d7308f-29b6-4c7a-8f76-60f63f17dc71',
  email: 'familia@example.com',
  tipo: 'familia',
  perfilCompleto: true,
  emailVerificado: true,
  mfaAtivo: false,
};
const profissionalId = '5d6751cb-0c2f-4de4-a08d-8329d4743813';
const plantaoId = 'd4858cf2-9620-43dd-b7d8-e5b572d353f0';
const serie: SeriePlantao = {
  id: 'f8bf8bdc-8218-4c06-82cb-494739eca118',
  plantaoBaseId: plantaoId,
  familiaId: familia.id,
  profissionalId,
  intervaloDias: 7,
  totalOcorrencias: 4,
  status: 'pendente',
  solicitadoPor: familia.id,
  respondidoPor: null,
  criadoEm: '2026-07-27T18:00:00.000Z',
  respondidoEm: null,
  ocorrencias: [],
};

describe('rotas de recorrencia de plantoes', () => {
  let service: PlantoesServiceContract;

  beforeEach(() => {
    service = {
      solicitarRecorrencia: vi.fn(async () => serie),
      buscarRecorrencia: vi.fn(async () => serie),
      aceitarRecorrencia: vi.fn(async () => ({ ...serie, status: 'ativa' as const })),
      recusarRecorrencia: vi.fn(async () => ({ ...serie, status: 'recusada' as const })),
    } as unknown as PlantoesServiceContract;
  });

  it('solicita e consulta uma serie recorrente finita', async () => {
    const createResponse = await request(testApp(service))
      .post(`/api/v1/plantoes/${plantaoId}/recorrencia`)
      .send({ intervaloDias: '7', totalOcorrencias: '4' });
    const getResponse = await request(testApp(service)).get(
      `/api/v1/plantoes/${plantaoId}/recorrencia`,
    );

    expect(createResponse.status).toBe(201);
    expect(getResponse.body.data).toEqual(serie);
    expect(service.solicitarRecorrencia).toHaveBeenCalledWith(familia, 'test-token', plantaoId, {
      intervaloDias: 7,
      totalOcorrencias: 4,
    });
  });

  it('aceita ou recusa a serie pelas rotas do profissional', async () => {
    const acceptResponse = await request(testApp(service)).post(
      `/api/v1/plantoes/${plantaoId}/recorrencia/${serie.id}/aceitar`,
    );
    const refuseResponse = await request(testApp(service)).post(
      `/api/v1/plantoes/${plantaoId}/recorrencia/${serie.id}/recusar`,
    );

    expect(acceptResponse.body.data.status).toBe('ativa');
    expect(refuseResponse.body.data.status).toBe('recusada');
    expect(service.aceitarRecorrencia).toHaveBeenCalledWith(
      familia,
      'test-token',
      plantaoId,
      serie.id,
    );
  });
});

const authenticate: RequestHandler = (_req, res, next) => {
  res.locals.usuario = familia;
  res.locals.accessToken = 'test-token';
  next();
};

function testApp(service: PlantoesServiceContract) {
  const app = express();
  app.use(express.json());
  app.use('/api/v1', createPlantoesRoutes(service, authenticate));
  app.use(errorHandler);
  return app;
}
