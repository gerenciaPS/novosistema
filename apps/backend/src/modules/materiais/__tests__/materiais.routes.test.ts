import type { AlertaMaterial, Material, RelatorioMateriais, Usuario } from '@quero-cuidar/shared';
import express, { type RequestHandler } from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

import { errorHandler } from '../../../shared/middlewares/error-handler';
import { createMateriaisRoutes } from '../materiais.routes';
import type { MateriaisServiceContract } from '../materiais.types';

const pacienteId = '690a5dde-a2b4-4cdd-af2e-7e0cd4e4a816';
const materialId = 'a4b572c0-c5cd-4e6a-b89e-05b60601140c';
const usuario: Usuario = {
  id: 'd7d7308f-29b6-4c7a-8f76-60f63f17dc71',
  email: 'familia@example.com',
  tipo: 'familia',
  perfilCompleto: true,
  emailVerificado: true,
  mfaAtivo: false,
};

function service(): MateriaisServiceContract {
  return {
    criar: vi.fn(async () => ({}) as Material),
    listar: vi.fn(async () => [] as Material[]),
    atualizar: vi.fn(async () => ({}) as Material),
    excluir: vi.fn(async () => undefined),
    consumir: vi.fn(async () => ({ id: materialId })),
    relatorio: vi.fn(async () => ({}) as RelatorioMateriais),
    listarAlertas: vi.fn(async () => [] as AlertaMaterial[]),
    solicitarUploadFoto: vi.fn(async () => ({
      bucket: 'fotos-materiais' as const,
      path: `${usuario.id}/${materialId}/foto.jpg`,
      token: 'upload-token',
    })),
    confirmarFoto: vi.fn(async () => ({ fotoUrl: 'https://signed.test/foto.jpg' }) as Material),
    removerFoto: vi.fn(async () => ({ fotoUrl: null }) as Material),
  };
}

const authenticate: RequestHandler = (_req, res, next) => {
  res.locals.usuario = usuario;
  res.locals.accessToken = 'token-do-usuario';
  next();
};

function appWith(serviceMock: MateriaisServiceContract) {
  const app = express();
  app.use(express.json());
  app.use('/api/v1', createMateriaisRoutes(serviceMock, authenticate));
  app.use(errorHandler);
  return app;
}

describe('rotas de materiais', () => {
  it('valida e encaminha um novo material', async () => {
    const serviceMock = service();
    const body = {
      nome: 'Fralda geriatrica G',
      categoria: 'fralda',
      quantidade: 40,
      unidade: 'unidade',
      dataCompra: '2026-07-20',
    };
    const response = await request(appWith(serviceMock))
      .post(`/api/v1/pacientes/${pacienteId}/materiais`)
      .send(body);
    expect(response.status).toBe(201);
    expect(serviceMock.criar).toHaveBeenCalledWith(
      usuario,
      'token-do-usuario',
      pacienteId,
      expect.objectContaining(body),
    );
  });

  it('encaminha consumo com plantao e quantidade', async () => {
    const serviceMock = service();
    const plantaoId = 'd4858cf2-9620-43dd-b7d8-e5b572d353f0';
    const response = await request(appWith(serviceMock))
      .post(`/api/v1/materiais/${materialId}/consumir`)
      .send({ plantaoId, quantidade: 2 });
    expect(response.status).toBe(201);
    expect(serviceMock.consumir).toHaveBeenCalledWith(usuario, 'token-do-usuario', materialId, {
      plantaoId,
      quantidade: 2,
    });
  });

  it('rejeita quantidade de consumo negativa', async () => {
    const serviceMock = service();
    const response = await request(appWith(serviceMock))
      .post(`/api/v1/materiais/${materialId}/consumir`)
      .send({ plantaoId: 'd4858cf2-9620-43dd-b7d8-e5b572d353f0', quantidade: -1 });
    expect(response.status).toBe(400);
    expect(serviceMock.consumir).not.toHaveBeenCalled();
  });

  it('prepara, confirma e remove a foto privada do material', async () => {
    const serviceMock = service();
    const app = appWith(serviceMock);
    const input = { mimeType: 'image/jpeg', tamanhoBytes: 1024 };
    const ticket = await request(app)
      .post(`/api/v1/materiais/${materialId}/foto/upload-url`)
      .send(input);
    expect(ticket.body.data.bucket).toBe('fotos-materiais');

    const confirmation = await request(app)
      .post(`/api/v1/materiais/${materialId}/foto/confirmar`)
      .send({ ...input, path: ticket.body.data.path });
    expect(confirmation.status).toBe(200);
    expect(serviceMock.confirmarFoto).toHaveBeenCalledWith(
      usuario,
      'token-do-usuario',
      materialId,
      expect.objectContaining({ path: ticket.body.data.path }),
    );

    const removal = await request(app).delete(`/api/v1/materiais/${materialId}/foto`);
    expect(removal.status).toBe(200);
    expect(serviceMock.removerFoto).toHaveBeenCalledWith(usuario, 'token-do-usuario', materialId);
  });
});
