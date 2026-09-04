import type {
  AnexoProntuario,
  ProntuarioCompleto,
  TemplateProntuario,
  Usuario,
} from '@quero-cuidar/shared';
import express, { type RequestHandler } from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { errorHandler } from '../../../shared/middlewares/error-handler';
import { createProntuariosRoutes } from '../prontuarios.routes';
import type { ProntuariosServiceContract } from '../prontuarios.types';

const usuario: Usuario = {
  id: '5d6751cb-0c2f-4de4-a08d-8329d4743813',
  email: 'profissional@example.com',
  tipo: 'cuidador',
  perfilCompleto: true,
  emailVerificado: true,
  mfaAtivo: false,
};
const plantaoId = 'd4858cf2-9620-43dd-b7d8-e5b572d353f0';
const pacienteId = '690a5dde-a2b4-4cdd-af2e-7e0cd4e4a816';
const prontuario: ProntuarioCompleto = {
  id: '79728ca1-5338-4554-a6c1-feefb59981d3',
  plantaoId,
  pacienteId,
  profissionalId: usuario.id,
  tipo: 'tipo1',
  status: 'rascunho',
  plantaoStatus: 'em_andamento',
  variacaoPediatrica: false,
  completo: true,
  descricaoCuidado: 'Cuidado realizado durante todo o plantao.',
  intercorrencias: '',
  tarefasExecutadas: true,
  dados: {
    estadoGeral: 'Paciente estavel e comunicativo.',
    nivelConsciencia: 'Alerta',
    humor: 'Tranquilo',
    segurancaAmbiente: [],
    riscoQueda: 'Baixo',
    avds: [],
    atividadesRealizadas: 'Caminhada assistida.',
    confirmacaoTecnica: true,
  },
  pediatrico: null,
  pacienteNome: 'Maria',
  profissionalNome: 'Marina',
  criadoEm: '2026-07-21T15:00:00.000Z',
  atualizadoEm: '2026-07-21T15:10:00.000Z',
  assinadoEm: null,
  finalizadoEm: null,
};
const anexo: AnexoProntuario = {
  id: '66cb5ba1-bfee-41ce-b6ef-b6cb51737efe',
  prontuarioId: prontuario.id,
  categoria: 'foto_clinica',
  nomeOriginal: 'pele-braco.jpg',
  mimeType: 'image/jpeg',
  tamanhoBytes: 1024,
  descricao: 'Registro da pele do braço.',
  criadoPor: usuario.id,
  urlAssinada: 'https://signed.test/pele-braco.jpg',
  criadoEm: '2026-07-21T15:20:00.000Z',
};
const template: TemplateProntuario = {
  id: 'df23516c-d1b1-4472-a254-421f131d699b',
  pacienteId,
  nome: 'Rotina domiciliar',
  orientacoesProfissional: 'Priorizar hidratacao e caminhada assistida.',
  atividadesSugeridas: ['Oferecer agua', 'Caminhar no corredor'],
  camposAdicionais: [
    {
      id: '04c73f42-3600-4a66-8854-5514c49ece0c',
      rotulo: 'Aceitacao alimentar',
      obrigatorio: true,
    },
  ],
  criadoEm: '2026-07-27T12:00:00.000Z',
  atualizadoEm: '2026-07-27T12:00:00.000Z',
};

function createService(): ProntuariosServiceContract {
  return {
    buscarTemplate: vi.fn(async () => template),
    salvarTemplate: vi.fn(async () => template),
    removerTemplate: vi.fn(async () => undefined),
    buscarPorPlantao: vi.fn(async () => prontuario),
    buscarPorId: vi.fn(async () => prontuario),
    atualizar: vi.fn(async () => prontuario),
    listarHistorico: vi.fn(async () => [prontuario]),
    listarAnexos: vi.fn(async () => [anexo]),
    solicitarUploadAnexo: vi.fn(async () => ({
      bucket: 'documentos-paciente' as const,
      path: `${usuario.id}/${prontuario.id}/anexo.jpg`,
      token: 'upload-token',
    })),
    confirmarAnexo: vi.fn(async () => anexo),
    removerAnexo: vi.fn(async () => undefined),
  };
}

const authenticate: RequestHandler = (_req, res, next) => {
  res.locals.usuario = usuario;
  res.locals.accessToken = 'test-token';
  next();
};

function testApp(service: ProntuariosServiceContract) {
  const app = express();
  app.use(express.json());
  app.use('/api/v1', createProntuariosRoutes(service, authenticate));
  app.use(errorHandler);
  return app;
}

describe('rotas de prontuario completo', () => {
  let service: ProntuariosServiceContract;

  beforeEach(() => {
    service = createService();
  });

  it('busca o prontuario pelo plantao', async () => {
    const response = await request(testApp(service)).get(
      `/api/v1/plantoes/${plantaoId}/prontuario`,
    );
    expect(response.status).toBe(200);
    expect(response.body.data.tipo).toBe('tipo1');
    expect(service.buscarPorPlantao).toHaveBeenCalledWith(usuario, 'test-token', plantaoId);
  });

  it('valida e salva o modelo estruturado correto', async () => {
    const response = await request(testApp(service))
      .put(`/api/v1/plantoes/${plantaoId}/prontuario`)
      .send({
        descricaoCuidado: prontuario.descricaoCuidado,
        intercorrencias: '',
        tarefasExecutadas: true,
        tipo: 'tipo1',
        dados: prontuario.dados,
      });
    expect(response.status).toBe(200);
    expect(service.atualizar).toHaveBeenCalledWith(
      usuario,
      'test-token',
      plantaoId,
      expect.objectContaining({ tipo: 'tipo1' }),
    );
  });

  it('lista o historico por cliente assistido', async () => {
    const response = await request(testApp(service)).get(
      `/api/v1/pacientes/${pacienteId}/prontuarios`,
    );
    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(1);
    expect(service.listarHistorico).toHaveBeenCalledWith(usuario, 'test-token', pacienteId);
  });

  it('configura e remove o template familiar do paciente', async () => {
    const app = testApp(service);
    const saved = await request(app)
      .put(`/api/v1/pacientes/${pacienteId}/template-prontuario`)
      .send({
        nome: template.nome,
        orientacoesProfissional: template.orientacoesProfissional,
        atividadesSugeridas: template.atividadesSugeridas,
        camposAdicionais: template.camposAdicionais,
      });
    expect(saved.status).toBe(200);
    expect(saved.body.data.nome).toBe(template.nome);
    expect(
      (await request(app).get(`/api/v1/pacientes/${pacienteId}/template-prontuario`)).status,
    ).toBe(200);
    expect(
      (await request(app).delete(`/api/v1/pacientes/${pacienteId}/template-prontuario`)).status,
    ).toBe(204);
  });

  it('prepara, confirma, lista e remove anexo clinico', async () => {
    const app = testApp(service);
    const input = {
      categoria: 'foto_clinica',
      nomeOriginal: 'pele-braco.jpg',
      mimeType: 'image/jpeg',
      tamanhoBytes: 1024,
      descricao: 'Registro da pele do braço.',
    };
    const ticket = await request(app)
      .post(`/api/v1/prontuarios/${prontuario.id}/anexos/upload-url`)
      .send(input);
    expect(ticket.status).toBe(200);
    expect(ticket.body.data.bucket).toBe('documentos-paciente');

    const confirmation = await request(app)
      .post(`/api/v1/prontuarios/${prontuario.id}/anexos/confirmar`)
      .send({ ...input, path: ticket.body.data.path });
    expect(confirmation.status).toBe(201);
    expect(confirmation.body.data.id).toBe(anexo.id);

    const list = await request(app).get(`/api/v1/prontuarios/${prontuario.id}/anexos`);
    expect(list.body.data).toHaveLength(1);

    const removal = await request(app).delete(
      `/api/v1/prontuarios/${prontuario.id}/anexos/${anexo.id}`,
    );
    expect(removal.status).toBe(204);
    expect(service.removerAnexo).toHaveBeenCalledWith(
      usuario,
      'test-token',
      prontuario.id,
      anexo.id,
    );
  });
});
