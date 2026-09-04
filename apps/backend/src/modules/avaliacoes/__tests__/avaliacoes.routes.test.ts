import type { AvaliacaoPublica, ReputacaoProfissional, Usuario } from '@quero-cuidar/shared';
import express, { type RequestHandler } from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

import { errorHandler } from '../../../shared/middlewares/error-handler';
import { createAvaliacoesRoutes } from '../avaliacoes.routes';
import type { AvaliacoesServiceContract } from '../avaliacoes.types';

const usuario: Usuario = {
  id: 'd7d7308f-29b6-4c7a-8f76-60f63f17dc71',
  email: 'familia@example.com',
  tipo: 'familia',
  perfilCompleto: true,
  emailVerificado: true,
  mfaAtivo: false,
};
const plantaoId = 'd4858cf2-9620-43dd-b7d8-e5b572d353f0';

function service(): AvaliacoesServiceContract {
  return {
    criar: vi.fn(async () => ({ id: 'a4b572c0-c5cd-4e6a-b89e-05b60601140c' })),
    listarPublicas: vi.fn(async () => [] as AvaliacaoPublica[]),
    obterReputacao: vi.fn(async () => ({}) as ReputacaoProfissional),
    listarRecebidas: vi.fn(async () => []),
    responder: vi.fn(async () => ({ respondidaEm: '2026-07-27T13:00:00.000Z' })),
  };
}

const authenticate: RequestHandler = (_req, res, next) => {
  res.locals.usuario = usuario;
  res.locals.accessToken = 'token-do-usuario';
  next();
};

function app(serviceMock: AvaliacoesServiceContract) {
  const instance = express();
  instance.use(express.json());
  instance.use('/api/v1', createAvaliacoesRoutes(serviceMock, authenticate));
  instance.use(errorHandler);
  return instance;
}

describe('rotas de avaliacoes', () => {
  it('valida e encaminha a avaliacao com o token do proprio usuario', async () => {
    const serviceMock = service();
    const response = await request(app(serviceMock))
      .post(`/api/v1/plantoes/${plantaoId}/avaliar`)
      .send({ nota: 4.5, comentarioPublico: 'Excelente cuidado.' });
    expect(response.status).toBe(201);
    expect(serviceMock.criar).toHaveBeenCalledWith(usuario, 'token-do-usuario', plantaoId, {
      nota: 4.5,
      comentarioPublico: 'Excelente cuidado.',
    });
  });

  it('rejeita nota com mais de uma casa decimal', async () => {
    const serviceMock = service();
    const response = await request(app(serviceMock))
      .post(`/api/v1/plantoes/${plantaoId}/avaliar`)
      .send({ nota: 4.55 });
    expect(response.status).toBe(400);
    expect(serviceMock.criar).not.toHaveBeenCalled();
  });

  it('valida e encaminha a resposta publica do profissional', async () => {
    const serviceMock = service();
    const avaliacaoId = 'a4b572c0-c5cd-4e6a-b89e-05b60601140c';
    const response = await request(app(serviceMock))
      .post(`/api/v1/avaliacoes/${avaliacaoId}/responder`)
      .send({ resposta: 'Obrigado pela confiança.' });
    expect(response.status).toBe(201);
    expect(serviceMock.responder).toHaveBeenCalledWith('token-do-usuario', avaliacaoId, {
      resposta: 'Obrigado pela confiança.',
    });
  });
});
