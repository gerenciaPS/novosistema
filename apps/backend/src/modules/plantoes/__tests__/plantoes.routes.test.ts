import express, { type RequestHandler } from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { errorHandler } from '../../../shared/middlewares/error-handler';
import { createPlantoesRoutes } from '../plantoes.routes';
import type { PlantoesServiceContract } from '../plantoes.types';

import {
  familia,
  profissionalId,
  plantaoId,
  plantao,
  interesse,
  negociacao,
  reagendamento,
} from './plantoes.fixtures';

function createService(): PlantoesServiceContract {
  return {
    criar: vi.fn(async () => plantao),
    listar: vi.fn(async () => [plantao]),
    buscar: vi.fn(async () => plantao),
    cancelar: vi.fn(async () => ({ ...plantao, status: 'cancelado' as const })),
    desistir: vi.fn(async () => ({
      ...plantao,
      profissionalId,
      status: 'cancelado' as const,
    })),
    convidar: vi.fn(async () => ({
      ...plantao,
      profissionalId,
      status: 'convite_enviado' as const,
    })),
    manifestarInteresse: vi.fn(async () => interesse),
    listarInteressados: vi.fn(async () => [interesse]),
    selecionarProfissional: vi.fn(async () => ({
      ...plantao,
      profissionalId,
      profissionalNome: 'Marina Oliveira',
      status: 'agendado' as const,
    })),
    aceitarConvite: vi.fn(async () => ({
      ...plantao,
      profissionalId,
      profissionalNome: 'Marina Oliveira',
      status: 'agendado' as const,
    })),
    recusarConvite: vi.fn(async () => ({
      ...plantao,
      profissionalId,
      profissionalNome: 'Marina Oliveira',
      status: 'recusado' as const,
    })),
    negociar: vi.fn(async () => negociacao),
    listarNegociacoes: vi.fn(async () => [negociacao]),
    aceitarNegociacao: vi.fn(async () => ({
      ...plantao,
      profissionalId,
      status: 'agendado' as const,
      valorBruto: negociacao.valorProposto,
    })),
    recusarNegociacao: vi.fn(async () => ({
      ...plantao,
      status: 'em_negociacao' as const,
    })),
    aceitarRisco: vi.fn(async () => plantao),
    solicitarReagendamento: vi.fn(async () => reagendamento),
    listarReagendamentos: vi.fn(async () => [reagendamento]),
    aceitarReagendamento: vi.fn(async () => ({
      ...plantao,
      profissionalId,
      status: 'agendado' as const,
      inicio: reagendamento.inicioProposto,
      fim: reagendamento.fimProposto,
    })),
    recusarReagendamento: vi.fn(async () => ({
      ...plantao,
      profissionalId,
      status: 'agendado' as const,
    })),
    solicitarRecorrencia: vi.fn(async () => Promise.reject(new Error('nao configurado'))),
    buscarRecorrencia: vi.fn(async () => null),
    aceitarRecorrencia: vi.fn(async () => Promise.reject(new Error('nao configurado'))),
    recusarRecorrencia: vi.fn(async () => Promise.reject(new Error('nao configurado'))),
  };
}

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

describe('rotas de plantoes', () => {
  let service: PlantoesServiceContract;

  beforeEach(() => {
    service = createService();
  });

  it('cria demanda aberta com dados normalizados', async () => {
    const response = await request(testApp(service)).post('/api/v1/plantoes').send({
      pacienteId: plantao.pacienteId,
      tipoSolicitacao: 'demanda_aberta',
      modoEscala: 'livre',
      inicio: plantao.inicio,
      fim: plantao.fim,
      valorBruto: '600',
    });

    expect(response.status).toBe(201);
    expect(service.criar).toHaveBeenCalledWith(
      familia,
      'test-token',
      expect.objectContaining({ valorBruto: 600, tipoSolicitacao: 'demanda_aberta' }),
    );
  });

  it('bloqueia convite direto sem profissional', async () => {
    const response = await request(testApp(service)).post('/api/v1/plantoes').send({
      pacienteId: plantao.pacienteId,
      tipoSolicitacao: 'convite_direto',
      modoEscala: 'livre',
      inicio: plantao.inicio,
      fim: plantao.fim,
      valorBruto: 600,
    });

    expect(response.status).toBe(400);
    expect(service.criar).not.toHaveBeenCalled();
  });

  it('manifesta interesse sem agendar automaticamente', async () => {
    const response = await request(testApp(service))
      .post(`/api/v1/plantoes/${plantaoId}/manifestar-interesse`)
      .send({ mensagem: 'Tenho disponibilidade.' });

    expect(response.status).toBe(201);
    expect(response.body.data.status).toBe('manifestado');
    expect(service.manifestarInteresse).toHaveBeenCalledWith(
      familia,
      'test-token',
      plantaoId,
      expect.objectContaining({ mensagem: 'Tenho disponibilidade.' }),
    );
  });

  it('seleciona profissional por acao da familia', async () => {
    const response = await request(testApp(service)).post(
      `/api/v1/plantoes/${plantaoId}/selecionar/${profissionalId}`,
    );

    expect(response.status).toBe(200);
    expect(response.body.data.status).toBe('agendado');
    expect(service.selecionarProfissional).toHaveBeenCalledWith(
      familia,
      'test-token',
      plantaoId,
      profissionalId,
    );
  });

  it('profissional aceita convite direto', async () => {
    const response = await request(testApp(service)).post(`/api/v1/plantoes/${plantaoId}/aceitar`);

    expect(response.status).toBe(200);
    expect(response.body.data.status).toBe('agendado');
    expect(service.aceitarConvite).toHaveBeenCalledWith(familia, 'test-token', plantaoId);
  });

  it('profissional recusa convite direto', async () => {
    const response = await request(testApp(service)).post(`/api/v1/plantoes/${plantaoId}/recusar`);

    expect(response.status).toBe(200);
    expect(response.body.data.status).toBe('recusado');
    expect(service.recusarConvite).toHaveBeenCalledWith(familia, 'test-token', plantaoId);
  });

  it('registra a desistência do profissional com motivo', async () => {
    const response = await request(testApp(service))
      .post(`/api/v1/plantoes/${plantaoId}/desistir`)
      .send({ motivo: 'Imprevisto de saúde que impede o atendimento.' });

    expect(response.status).toBe(200);
    expect(response.body.data.status).toBe('cancelado');
    expect(service.desistir).toHaveBeenCalledWith(
      familia,
      'test-token',
      plantaoId,
      expect.objectContaining({ motivo: 'Imprevisto de saúde que impede o atendimento.' }),
    );
  });

  it('lista e aceita a proposta pendente de negociacao', async () => {
    const listResponse = await request(testApp(service)).get(
      `/api/v1/plantoes/${plantaoId}/negociacoes`,
    );
    const acceptResponse = await request(testApp(service)).post(
      `/api/v1/plantoes/${plantaoId}/negociacoes/${negociacao.id}/aceitar`,
    );

    expect(listResponse.status).toBe(200);
    expect(listResponse.body.data).toEqual([negociacao]);
    expect(acceptResponse.status).toBe(200);
    expect(acceptResponse.body.data.status).toBe('agendado');
    expect(service.aceitarNegociacao).toHaveBeenCalledWith(
      familia,
      'test-token',
      plantaoId,
      negociacao.id,
    );
  });

  it('recusa a proposta pendente de negociacao', async () => {
    const response = await request(testApp(service)).post(
      `/api/v1/plantoes/${plantaoId}/negociacoes/${negociacao.id}/recusar`,
    );

    expect(response.status).toBe(200);
    expect(service.recusarNegociacao).toHaveBeenCalledWith(
      familia,
      'test-token',
      plantaoId,
      negociacao.id,
    );
  });

  it('cria e lista uma solicitacao de reagendamento', async () => {
    const createResponse = await request(testApp(service))
      .post(`/api/v1/plantoes/${plantaoId}/reagendamentos`)
      .send({
        inicioProposto: reagendamento.inicioProposto,
        fimProposto: reagendamento.fimProposto,
      });
    const listResponse = await request(testApp(service)).get(
      `/api/v1/plantoes/${plantaoId}/reagendamentos`,
    );

    expect(createResponse.status).toBe(201);
    expect(listResponse.body.data).toEqual([reagendamento]);
    expect(service.solicitarReagendamento).toHaveBeenCalledWith(
      familia,
      'test-token',
      plantaoId,
      expect.objectContaining({ inicioProposto: reagendamento.inicioProposto }),
    );
  });

  it('aceita e recusa reagendamentos pelas rotas autenticadas', async () => {
    const acceptResponse = await request(testApp(service)).post(
      `/api/v1/plantoes/${plantaoId}/reagendamentos/${reagendamento.id}/aceitar`,
    );
    const refuseResponse = await request(testApp(service)).post(
      `/api/v1/plantoes/${plantaoId}/reagendamentos/${reagendamento.id}/recusar`,
    );

    expect(acceptResponse.status).toBe(200);
    expect(acceptResponse.body.data.inicio).toBe(reagendamento.inicioProposto);
    expect(refuseResponse.status).toBe(200);
    expect(service.aceitarReagendamento).toHaveBeenCalledWith(
      familia,
      'test-token',
      plantaoId,
      reagendamento.id,
    );
    expect(service.recusarReagendamento).toHaveBeenCalledWith(
      familia,
      'test-token',
      plantaoId,
      reagendamento.id,
    );
  });

  it('recusa identificador invalido antes de consultar o servico', async () => {
    const response = await request(testApp(service)).get('/api/v1/plantoes/invalido');

    expect(response.status).toBe(400);
    expect(service.buscar).not.toHaveBeenCalled();
  });
});
