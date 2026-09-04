import type {
  ExtratoFinanceiroItem,
  ProjecaoSemanal,
  ResumoFinanceiroFamilia,
  ResumoFinanceiroProfissional,
  Usuario,
} from '@quero-cuidar/shared';
import express, { type RequestHandler } from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

import { errorHandler } from '../../../shared/middlewares/error-handler';
import { createFinanceiroRoutes } from '../financeiro.routes';
import type { FinanceiroServiceContract } from '../financeiro.types';

const familia: Usuario = {
  id: 'd7d7308f-29b6-4c7a-8f76-60f63f17dc71',
  email: 'familia@example.com',
  tipo: 'familia',
  perfilCompleto: true,
  emailVerificado: true,
  mfaAtivo: false,
};

const resumoFamilia: ResumoFinanceiroFamilia = {
  mes: '2026-07',
  totalPago: 200,
  totalEstornado: 0,
  totalPendente: 0,
  quantidadePagos: 1,
  quantidadeEstornos: 0,
  quantidadePendentes: 0,
};

function service(): FinanceiroServiceContract {
  return {
    resumoFamilia: vi.fn(async () => resumoFamilia),
    extratoFamilia: vi.fn(async () => [] as ExtratoFinanceiroItem[]),
    resumoProfissional: vi.fn(async () => ({}) as ResumoFinanceiroProfissional),
    extratoProfissional: vi.fn(async () => [] as ExtratoFinanceiroItem[]),
    projecaoSemanal: vi.fn(async () => ({}) as ProjecaoSemanal),
  };
}

const authenticate: RequestHandler = (_req, res, next) => {
  res.locals.usuario = familia;
  res.locals.accessToken = 'token-do-usuario';
  next();
};

function appWith(serviceMock: FinanceiroServiceContract) {
  const app = express();
  app.use('/api/v1', createFinanceiroRoutes(serviceMock, authenticate));
  app.use(errorHandler);
  return app;
}

describe('rotas financeiras', () => {
  it('repassa usuario, token e mes validado ao resumo familiar', async () => {
    const serviceMock = service();
    const result = await request(appWith(serviceMock)).get(
      '/api/v1/financeiro/familia/resumo?mes=2026-07',
    );
    expect(result.status).toBe(200);
    expect(result.body.data).toEqual(resumoFamilia);
    expect(serviceMock.resumoFamilia).toHaveBeenCalledWith(familia, 'token-do-usuario', '2026-07');
  });

  it('rejeita mes invalido antes de consultar os dados', async () => {
    const serviceMock = service();
    const result = await request(appWith(serviceMock)).get(
      '/api/v1/financeiro/familia/extrato?mes=2026-15',
    );
    expect(result.status).toBe(400);
    expect(serviceMock.extratoFamilia).not.toHaveBeenCalled();
  });
});
