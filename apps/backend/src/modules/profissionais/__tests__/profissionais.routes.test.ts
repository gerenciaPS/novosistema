import type { ProfissionalPublico, Usuario } from '@quero-cuidar/shared';
import express, { type RequestHandler } from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { errorHandler } from '../../../shared/middlewares/error-handler';
import { createProfissionaisRoutes } from '../profissionais.routes';
import type { ProfissionaisServiceContract } from '../profissionais.types';

const usuario: Usuario = {
  id: 'd7d7308f-29b6-4c7a-8f76-60f63f17dc71',
  email: 'familia@example.com',
  tipo: 'familia',
  perfilCompleto: true,
  emailVerificado: true,
  mfaAtivo: false,
};

const profissional = {
  id: '4cb63cd6-c3a8-45fd-8f58-08831ca2bc3c',
  usuarioId: '5d6751cb-0c2f-4de4-a08d-8329d4743813',
  codigoPublico: 'QC-B6D97F2C',
  tipo: 'cuidador',
  categoriaAtuacao: 'plantao',
  profissao: 'cuidador',
  especialidade: null,
  nomeCompleto: 'Marina Oliveira Santos',
  cidade: 'Sao Paulo',
  uf: 'SP',
  formacao: 'Curso de cuidador',
  experienciaAnos: 5,
  experienciaProfissional: 'Experiencia em cuidado domiciliar.',
  locaisTrabalho: [],
  casosClinicos: [],
  cursos: [],
  especializacoes: [],
  bio: 'Perfil publico',
  modoTrabalho: 'Rotina organizada',
  valorHora: 45,
  valorPlantao: null,
  raioAtuacaoKm: 50,
  disponibilidade: [],
  fotoUrl: null,
  videoApresentacaoUrl: null,
  score: 0,
  selo: null,
  totalPlantoes: 0,
  participaPlantoes: true,
} satisfies ProfissionalPublico;

function createService(): ProfissionaisServiceContract {
  return {
    buscar: vi.fn(async () => ({
      data: [],
      paginacao: { pagina: 1, tamanhoPagina: 12, total: 0, totalPaginas: 0 },
    })),
    detalhar: vi.fn(async () => ({ profissional, favorito: false })),
    listarFavoritos: vi.fn(async () => [profissional]),
    favoritar: vi.fn(async () => undefined),
    desfavoritar: vi.fn(async () => undefined),
  };
}

const authenticate: RequestHandler = (_req, res, next) => {
  res.locals.usuario = usuario;
  res.locals.accessToken = 'access-token-teste';
  next();
};

function testApp(service: ProfissionaisServiceContract) {
  const app = express();
  app.use(express.json());
  app.use('/api/v1', createProfissionaisRoutes(service, authenticate));
  app.use(errorHandler);
  return app;
}

describe('rotas de busca profissional', () => {
  let service: ProfissionaisServiceContract;

  beforeEach(() => {
    service = createService();
  });

  it('normaliza os filtros da busca', async () => {
    const response = await request(testApp(service)).get('/api/v1/profissionais/buscar').query({
      pacienteId: 'd4858cf2-9620-43dd-b7d8-e5b572d353f0',
      distanciaMaxKm: '25',
      apenasDisponiveis: 'true',
      apenasPlantoes: 'true',
      termo: 'Marina',
      experiencia: 'Alzheimer',
      disponibilidadeEm: '2026-07-27T08:00:00-03:00',
      disponibilidadeAte: '2026-07-27T16:00:00-03:00',
    });

    expect(response.status).toBe(200);
    expect(service.buscar).toHaveBeenCalledWith(
      usuario,
      'access-token-teste',
      expect.objectContaining({
        distanciaMaxKm: 25,
        apenasDisponiveis: true,
        apenasPlantoes: true,
        termo: 'Marina',
        experiencia: 'Alzheimer',
        disponibilidadeEm: '2026-07-27T08:00:00-03:00',
        disponibilidadeAte: '2026-07-27T16:00:00-03:00',
      }),
    );
  });

  it('adiciona e remove um favorito', async () => {
    const add = await request(testApp(service)).post(`/api/v1/favoritos/${profissional.usuarioId}`);
    const remove = await request(testApp(service)).delete(
      `/api/v1/favoritos/${profissional.usuarioId}`,
    );

    expect(add.status).toBe(204);
    expect(remove.status).toBe(204);
    expect(service.favoritar).toHaveBeenCalledWith(
      usuario,
      'access-token-teste',
      profissional.usuarioId,
    );
    expect(service.desfavoritar).toHaveBeenCalledWith(
      usuario,
      'access-token-teste',
      profissional.usuarioId,
    );
  });

  it('recusa identificador profissional invalido', async () => {
    const response = await request(testApp(service)).get('/api/v1/profissionais/invalido');

    expect(response.status).toBe(400);
    expect(service.detalhar).not.toHaveBeenCalled();
  });
});
