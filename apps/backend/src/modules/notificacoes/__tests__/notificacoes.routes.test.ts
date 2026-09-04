import type {
  AcessoExterno,
  ContatoExterno,
  Notificacao,
  SessaoAcessoExterno,
  Usuario,
} from '@quero-cuidar/shared';
import express, { type RequestHandler } from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

import { errorHandler } from '../../../shared/middlewares/error-handler';
import { createNotificacoesRoutes } from '../notificacoes.routes';
import type { NotificacoesServiceContract } from '../notificacoes.types';

const usuario: Usuario = {
  id: 'd7d7308f-29b6-4c7a-8f76-60f63f17dc71',
  email: 'familia@example.com',
  tipo: 'familia',
  perfilCompleto: true,
  emailVerificado: true,
  mfaAtivo: false,
};
function service(): NotificacoesServiceContract {
  return {
    listar: vi.fn(async () => [] as Notificacao[]),
    marcarLida: vi.fn(async () => undefined),
    marcarTodasLidas: vi.fn(async () => undefined),
    obterPreferencias: vi.fn(async () => ({
      push: true,
      email: true,
      whatsapp: false,
      resumoDiarioEmail: false,
      horarioResumo: 8,
      tiposSilenciados: [],
    })),
    atualizarPreferencias: vi.fn(async (_u, _t, input) => input),
    listarContatos: vi.fn(async () => [] as ContatoExterno[]),
    criarContato: vi.fn(async () => ({}) as ContatoExterno),
    excluirContato: vi.fn(async () => undefined),
    inscreverPush: vi.fn(async () => ({ id: 'a4b572c0-c5cd-4e6a-b89e-05b60601140c' })),
    listarAcessos: vi.fn(async () => [] as AcessoExterno[]),
    criarAcesso: vi.fn(async () => ({
      id: 'a4b572c0-c5cd-4e6a-b89e-05b60601140c',
      link: 'https://example.com/acesso-externo?token=abc',
      senhaTemporaria: 'senha-segura',
    })),
    revogarAcesso: vi.fn(async () => undefined),
    acessarExterno: vi.fn(async () => ({}) as SessaoAcessoExterno),
    orientarExterno: vi.fn(async () => ({ id: 'a4b572c0-c5cd-4e6a-b89e-05b60601140c' })),
  };
}
const authenticate: RequestHandler = (_req, res, next) => {
  res.locals.usuario = usuario;
  res.locals.accessToken = 'token-do-usuario';
  next();
};
function appWith(mock: NotificacoesServiceContract) {
  const app = express();
  app.use(express.json());
  app.use('/api/v1', createNotificacoesRoutes(mock, authenticate));
  app.use(errorHandler);
  return app;
}

describe('rotas de notificacoes', () => {
  it('encaminha filtro de nao lidas com token autenticado', async () => {
    const mock = service();
    const response = await request(appWith(mock)).get('/api/v1/notificacoes?lida=false');
    expect(response.status).toBe(200);
    expect(mock.listar).toHaveBeenCalledWith(usuario, 'token-do-usuario', false);
  });

  it('valida e salva preferencias', async () => {
    const mock = service();
    const input = {
      push: true,
      email: false,
      whatsapp: false,
      resumoDiarioEmail: true,
      horarioResumo: 9,
      tiposSilenciados: ['plantao_iniciando'],
    };
    const response = await request(appWith(mock))
      .put('/api/v1/preferencias-notificacao')
      .send(input);
    expect(response.status).toBe(200);
    expect(mock.atualizarPreferencias).toHaveBeenCalledWith(usuario, 'token-do-usuario', input);
  });

  it('permite abrir link externo sem sessao da plataforma', async () => {
    const mock = service();
    const body = { token: 'a'.repeat(32), senha: 'senha-segura' };
    const response = await request(appWith(mock)).post('/api/v1/acesso-externo/abrir').send(body);
    expect(response.status).toBe(200);
    expect(mock.acessarExterno).toHaveBeenCalledWith(body);
  });

  it('rejeita inscricao push incompleta', async () => {
    const mock = service();
    const response = await request(appWith(mock))
      .post('/api/v1/web-push/inscrever')
      .send({ endpoint: 'x' });
    expect(response.status).toBe(400);
    expect(mock.inscreverPush).not.toHaveBeenCalled();
  });
});
