import type { Usuario } from '@quero-cuidar/shared';
import express, { type RequestHandler } from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

import { errorHandler } from '../../../shared/middlewares/error-handler';
import { createAdmissoesRoutes } from '../admissoes.routes';
import type { AdmissoesServiceContract } from '../admissoes.types';

const ids = {
  admin: '0e749fc9-f388-4fba-a456-616b465a5518',
  interview: '39d75d84-1d86-4118-b610-eb403b8f254a',
};

function user(type: Usuario['tipo']): Usuario {
  return {
    id: ids.admin,
    email: `${type}@example.com`,
    tipo: type,
    perfilCompleto: true,
    emailVerificado: true,
    mfaAtivo: false,
  };
}

function service(): AdmissoesServiceContract {
  return {
    verificarAcesso: vi.fn(async () => ({ permitido: true as const })),
    listarEntrevistadores: vi.fn(async () => []),
    listarProfissionais: vi.fn(async () => []),
    obterEntrevista: vi.fn(async () => {
      throw new Error('not used');
    }),
    salvarEntrevista: vi.fn(async () => ({ id: ids.interview })),
    solicitarUpload: vi.fn(async () => ({ path: 'actor/interview/file.jpg', token: 'token' })),
    confirmarUpload: vi.fn(async () => ({ id: ids.interview })),
  };
}

function app(type: Usuario['tipo'], fake = service()) {
  const authenticate: RequestHandler = (_req, res, next) => {
    res.locals.usuario = user(type);
    res.locals.accessToken = 'access-token';
    next();
  };
  const result = express();
  result.use(express.json());
  result.use('/api/v1', createAdmissoesRoutes(fake, authenticate));
  result.use(errorHandler);
  return { app: result, service: fake };
}

describe('rotas de admissao empresarial', () => {
  it('permite ao administrador salvar um rascunho incompleto', async () => {
    const context = app('admin');
    const response = await request(context.app).post('/api/v1/admissoes/entrevistas').send({
      entrevistadorId: ids.admin,
      dataEntrevista: '2026-10-26',
    });
    expect(response.status).toBe(201);
    expect(response.body.data.id).toBe(ids.interview);
    expect(context.service.salvarEntrevista).toHaveBeenCalledWith(
      expect.objectContaining({ tipo: 'admin' }),
      'access-token',
      null,
      expect.objectContaining({ etapaAtual: 0, consentimento: false }),
      false,
    );
  });

  it('bloqueia familia e profissional antes de acessar o service', async () => {
    for (const type of ['familia', 'cuidador'] as const) {
      const context = app(type);
      const response = await request(context.app).get('/api/v1/admissoes/profissionais');
      expect(response.status).toBe(403);
      expect(context.service.listarProfissionais).not.toHaveBeenCalled();
    }
  });

  it('recusa finalizar sem os campos obrigatorios', async () => {
    const context = app('admin');
    const response = await request(context.app)
      .post(`/api/v1/admissoes/entrevistas/${ids.interview}/finalizar`)
      .send({ entrevistadorId: ids.admin, dataEntrevista: '2026-10-26' });
    expect(response.status).toBe(400);
    expect(context.service.salvarEntrevista).not.toHaveBeenCalled();
  });
});
