import type {
  EventoPresenca,
  ProntuarioMinimo,
  SolicitacaoPresencaExcepcional,
  UploadPresencaTicket,
  Usuario,
} from '@quero-cuidar/shared';
import express, { type RequestHandler } from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { errorHandler } from '../../../shared/middlewares/error-handler';
import { createPresencaRoutes } from '../presenca.routes';
import type { PresencaServiceContract } from '../presenca.types';

const profissional: Usuario = {
  id: '5d6751cb-0c2f-4de4-a08d-8329d4743813',
  email: 'profissional@example.com',
  tipo: 'cuidador',
  perfilCompleto: true,
  emailVerificado: true,
  mfaAtivo: false,
};
const plantaoId = 'd4858cf2-9620-43dd-b7d8-e5b572d353f0';
const solicitacaoId = '087d7011-495a-4b2f-bde0-996a2c29a49a';
const accessToken = 'test-token';
const fotoPath = `${profissional.id}/${plantaoId}/checkin/5cc850aa-4aae-4f28-88ea-c14fbb557d0f.jpg`;

const evento: EventoPresenca = {
  id: 'fc2ed27c-ff4c-4ff1-8181-ae894c77ded8',
  plantaoId,
  profissionalId: profissional.id,
  tipo: 'checkin',
  fotoPath,
  latitude: -23.55052,
  longitude: -46.633308,
  distanciaMetros: 18.4,
  precisaoMetros: 12,
  registradoEm: '2026-07-21T15:00:00.000Z',
  aprovadoPorFamiliaId: null,
  motivoExcepcional: null,
};

const solicitacao: SolicitacaoPresencaExcepcional = {
  id: solicitacaoId,
  plantaoId,
  profissionalId: profissional.id,
  tipo: 'checkin',
  motivo: 'O transito atrasou minha chegada ao local.',
  fotoPath,
  latitude: -23.55052,
  longitude: -46.633308,
  distanciaMetros: 18.4,
  precisaoMetros: 12,
  status: 'pendente',
  solicitadoEm: '2026-07-21T15:00:00.000Z',
  lembreteEm: '2026-07-21T15:15:00.000Z',
  expiraEm: '2026-07-21T15:30:00.000Z',
  lembreteEnviadoEm: null,
  respondidoEm: null,
  respondidoPor: null,
};

const prontuario: ProntuarioMinimo = {
  id: '79728ca1-5338-4554-a6c1-feefb59981d3',
  plantaoId,
  pacienteId: '690a5dde-a2b4-4cdd-af2e-7e0cd4e4a816',
  profissionalId: profissional.id,
  status: 'rascunho',
  descricaoCuidado: 'Cuidados de higiene e alimentacao realizados.',
  intercorrencias: '',
  tarefasExecutadas: true,
  criadoEm: '2026-07-21T15:00:00.000Z',
  atualizadoEm: '2026-07-21T15:00:00.000Z',
  finalizadoEm: null,
};

const upload: UploadPresencaTicket = {
  bucket: 'checkins',
  path: fotoPath,
  token: 'token-assinado-com-tamanho-valido',
};

function createService(): PresencaServiceContract {
  return {
    solicitarUpload: vi.fn(async () => upload),
    registrarCheckin: vi.fn(async () => evento),
    registrarCheckout: vi.fn(async () => ({ ...evento, tipo: 'checkout' as const })),
    solicitarExcecao: vi.fn(async () => solicitacao),
    solicitarExcecaoCheckout: vi.fn(async () => ({ ...solicitacao, tipo: 'checkout' as const })),
    listarEventos: vi.fn(async () => [evento]),
    listarSolicitacoes: vi.fn(async () => [solicitacao]),
    responderSolicitacao: vi.fn(async (_usuario, _accessToken, _id, aprovar) => ({
      ...solicitacao,
      status: aprovar ? ('aprovada' as const) : ('recusada' as const),
    })),
    buscarProntuario: vi.fn(async () => prontuario),
    atualizarProntuario: vi.fn(async () => prontuario),
  };
}

const authenticate: RequestHandler = (_req, res, next) => {
  res.locals.usuario = profissional;
  res.locals.accessToken = accessToken;
  next();
};

function testApp(service: PresencaServiceContract) {
  const app = express();
  app.use(express.json());
  app.use('/api/v1', createPresencaRoutes(service, authenticate));
  app.use(errorHandler);
  return app;
}

describe('rotas de presenca', () => {
  let service: PresencaServiceContract;

  beforeEach(() => {
    service = createService();
  });

  it('registra check-in com foto e coordenadas validadas', async () => {
    const response = await request(testApp(service))
      .post(`/api/v1/plantoes/${plantaoId}/checkin`)
      .send({
        fotoPath,
        latitude: -23.55052,
        longitude: -46.633308,
        precisaoMetros: 12,
        dispositivoInfo: { plataforma: 'web' },
      });

    expect(response.status).toBe(201);
    expect(response.body.data.tipo).toBe('checkin');
    expect(service.registrarCheckin).toHaveBeenCalledWith(
      profissional,
      accessToken,
      plantaoId,
      expect.objectContaining({ latitude: -23.55052 }),
    );
  });

  it('rejeita check-out sem PIN valido no schema', async () => {
    const response = await request(testApp(service))
      .post(`/api/v1/plantoes/${plantaoId}/checkout`)
      .send({
        fotoPath,
        latitude: -23.55052,
        longitude: -46.633308,
        assinaturaPin: '12',
      });

    expect(response.status).toBe(400);
    expect(service.registrarCheckout).not.toHaveBeenCalled();
  });

  it('cria solicitacao excepcional com motivo obrigatorio', async () => {
    const response = await request(testApp(service))
      .post(`/api/v1/plantoes/${plantaoId}/checkin-excepcional`)
      .send({
        fotoPath,
        latitude: -23.55052,
        longitude: -46.633308,
        motivo: solicitacao.motivo,
      });

    expect(response.status).toBe(201);
    expect(response.body.data.status).toBe('pendente');
  });

  it('aprova solicitacao por endpoint dedicado', async () => {
    const response = await request(testApp(service)).post(
      `/api/v1/solicitacoes-presenca/${solicitacaoId}/aprovar`,
    );

    expect(response.status).toBe(200);
    expect(response.body.data.status).toBe('aprovada');
    expect(service.responderSolicitacao).toHaveBeenCalledWith(
      profissional,
      accessToken,
      solicitacaoId,
      true,
    );
  });

  it('salva prontuario minimo normalizado', async () => {
    const response = await request(testApp(service))
      .put(`/api/v1/plantoes/${plantaoId}/prontuario-minimo`)
      .send({
        descricaoCuidado: prontuario.descricaoCuidado,
        intercorrencias: '',
        tarefasExecutadas: true,
      });

    expect(response.status).toBe(200);
    expect(service.atualizarProntuario).toHaveBeenCalledWith(
      profissional,
      accessToken,
      plantaoId,
      expect.objectContaining({ tarefasExecutadas: true }),
    );
  });
});
