import type { Usuario, VinculoGestorFamilia } from '@quero-cuidar/shared';
import express, { type RequestHandler } from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

import { errorHandler } from '../../../shared/middlewares/error-handler';
import { createGestaoEscalaRoutes } from '../gestao-escala.routes';
import type { GestaoEscalaServiceContract } from '../gestao-escala.types';

const ids = {
  admin: '0e749fc9-f388-4fba-a456-616b465a5518',
  familia: '89000b4d-83a2-426d-924a-0dc3d67c4f62',
  gestor: '42b505db-507f-462d-9a28-758facf8b556',
  vinculo: 'd5f54a77-ff11-4662-a5d2-a47968670be9',
};

const vinculo: VinculoGestorFamilia = {
  id: ids.vinculo,
  gestorId: ids.gestor,
  gestorNome: 'Gestora de Escala',
  gestorEmail: 'gestor@example.com',
  familiaId: ids.familia,
  familiaNome: 'Familia Souza',
  familiaEmail: 'familia@example.com',
  origem: 'familia',
  status: 'ativo',
  contatoEndereco: false,
  preferenciasRotina: false,
  criadoEm: '2026-08-04T12:00:00-03:00',
  revogadoEm: null,
};

function usuario(tipo: Usuario['tipo']): Usuario {
  return {
    id: tipo === 'admin' ? ids.admin : tipo === 'familia' ? ids.familia : ids.gestor,
    email: `${tipo}@example.com`,
    tipo,
    perfilCompleto: true,
    emailVerificado: true,
    mfaAtivo: false,
  };
}

function service(): GestaoEscalaServiceContract {
  return {
    listarCasasMensais: vi.fn(async () => []),
    salvarConfiguracaoCasa: vi.fn(async () => ({ id: ids.vinculo })),
    gerarCompetencia: vi.fn(async () => ({ id: ids.vinculo })),
    listarEspacosMensais: vi.fn(async () => []),
    publicarCompetencia: vi.fn(async () => ({ id: ids.vinculo })),
    criarEspacoExtra: vi.fn(async () => ({ id: ids.vinculo })),
    atribuirPlantoesMensais: vi.fn(async (_usuario, _token, input) => ({
      plantaoIds: input.espacoIds,
      quantidade: input.espacoIds.length,
    })),
    editarEspacoMensal: vi.fn(async (_usuario, _token, espacoId) => ({ id: espacoId })),
    cancelarPlantaoMensal: vi.fn(async (_usuario, _token, plantaoId) => ({ id: plantaoId })),
    listarHistoricoEspaco: vi.fn(async () => []),
    vincularGestorPaciente: vi.fn(async () => ({ id: ids.vinculo })),
    convidarGestor: vi.fn(async (_usuario, input) => ({
      usuarioId: ids.gestor,
      email: input.email,
      nomeCompleto: input.nomeCompleto,
      mensagem: 'Convite criado.',
    })),
    listarVinculos: vi.fn(async () => [vinculo]),
    criarVinculo: vi.fn(async () => vinculo),
    revogarVinculo: vi.fn(async () => undefined),
    atualizarCompartilhamento: vi.fn(async () => ({ ...vinculo, contatoEndereco: true })),
    listarPagadores: vi.fn(async () => []),
    atualizarPagadorEmpresa: vi.fn(async () => ({
      id: 'f8661039-a776-493e-a288-6668eec5e280',
      tipo: 'empresa' as const,
      nome: 'Presença Saúde',
      documento: '12345678000190',
      documentoCadastrado: true,
      familiaId: null,
      status: 'ativo' as const,
    })),
    buscarSemana: vi.fn(async (_usuario, _token, query) => ({
      inicio: query.inicio,
      fim: '2026-08-09',
      visao: query.visao,
      profissionais: [],
      pagadores: [],
      plantoes: [],
      espacos: [],
    })),
    criarConvite: vi.fn(async () => ({
      plantaoId: 'f44c620d-30a5-45cf-9d83-bad9b1fc44d4',
      status: 'convite_enviado' as const,
    })),
    buscarFechamentoMes: vi.fn(async () => []),
    atualizarNecessidade: vi.fn(async (_usuario, _token, espacoId) => ({ id: espacoId })),
    registrarDisponibilidade: vi.fn(async (_usuario, _token, input) => ({
      respostaId: '4b68f889-5b38-42bb-aee8-96844c84d125',
      quantidadeConvites: input.espacoIds.length,
      status: 'convites_nao_confirmados' as const,
    })),
    listarAuditoria: vi.fn(async () => []),
    confirmarRiscoSemanal: vi.fn(async (_usuario, _token, plantaoId) => ({
      plantaoId,
      quantidadeConfirmada: 3,
      semanaInicio: '2026-08-03',
      confirmadoEm: '2026-08-04T12:00:00-03:00',
    })),
  };
}

function app(tipo: Usuario['tipo'], fake = service()) {
  const authenticate: RequestHandler = (_req, res, next) => {
    res.locals.usuario = usuario(tipo);
    res.locals.accessToken = 'access-token';
    next();
  };
  const result = express();
  result.use(express.json());
  result.use('/api/v1', createGestaoEscalaRoutes(fake, authenticate));
  result.use(errorHandler);
  return { app: result, service: fake };
}

describe('rotas de gestao de escala', () => {
  it('permite somente ao administrador convidar um gestor', async () => {
    const admin = app('admin');
    const response = await request(admin.app)
      .post('/api/v1/gestao-escalas/gestores/convidar')
      .send({ email: 'gestor@example.com', nomeCompleto: 'Gestora de Escala' });
    expect(response.status).toBe(201);
    expect(admin.service.convidarGestor).toHaveBeenCalled();

    const family = app('familia');
    expect(
      (
        await request(family.app)
          .post('/api/v1/gestao-escalas/gestores/convidar')
          .send({ email: 'gestor@example.com', nomeCompleto: 'Gestora de Escala' })
      ).status,
    ).toBe(403);
    expect(family.service.convidarGestor).not.toHaveBeenCalled();
  });

  it('permite ao gestor configurar uma casa e gerar a competencia mensal', async () => {
    const context = app('gestor_escala');
    const patientId = '2237c90e-c84b-41db-90f9-1db0ae98ecf4';
    const config = await request(context.app)
      .put(`/api/v1/gestao-escalas/mensal/casas/${patientId}/configuracao`)
      .send({
        modalidade: 'vinte_quatro_horas',
        diasSemana: [0, 1, 2, 3, 4, 5, 6],
        horarioDiaInicio: '07:00',
        horarioDiaFim: '19:00',
        horarioNoiteInicio: '19:00',
        horarioNoiteFim: '07:00',
        valorPadrao: 200,
        pagadorPadraoId: null,
      });
    expect(config.status).toBe(200);
    const generated = await request(context.app)
      .post(`/api/v1/gestao-escalas/mensal/casas/${patientId}/competencias`)
      .send({ mes: '2026-10-01' });
    expect(generated.status).toBe(201);
    expect(context.service.gerarCompetencia).toHaveBeenCalled();
  });

  it('permite que a familia vincule gestor e altere uma categoria', async () => {
    const context = app('familia');
    expect(
      (
        await request(context.app)
          .post('/api/v1/gestao-escalas/vinculos')
          .send({ gestorEmail: 'gestor@example.com' })
      ).status,
    ).toBe(201);
    const response = await request(context.app)
      .patch(`/api/v1/gestao-escalas/vinculos/${ids.vinculo}/compartilhamento`)
      .send({ categoria: 'contato_endereco', habilitado: true });
    expect(response.status).toBe(200);
    expect(response.body.data.contatoEndereco).toBe(true);
  });

  it('permite editar, consultar historico e cancelar um plantao mensal', async () => {
    const context = app('gestor_escala');
    const espacoId = '2237c90e-c84b-41db-90f9-1db0ae98ecf4';
    const plantaoId = 'f44c620d-30a5-45cf-9d83-bad9b1fc44d4';
    const edit = await request(context.app)
      .patch(`/api/v1/gestao-escalas/mensal/espacos/${espacoId}`)
      .send({
        plantaoId,
        inicio: '2026-10-21T10:00:00-03:00',
        fim: '2026-10-21T22:00:00-03:00',
        valor: 250,
        observacoes: 'Horário ajustado',
      });
    expect(edit.status).toBe(200);
    expect(
      (
        await request(context.app).get(
          `/api/v1/gestao-escalas/mensal/espacos/${espacoId}/historico`,
        )
      ).status,
    ).toBe(200);
    const cancel = await request(context.app)
      .post(`/api/v1/gestao-escalas/mensal/plantoes/${plantaoId}/cancelar`)
      .send({ motivoCodigo: 'alteracao_demanda', motivoTexto: 'Casa sem necessidade nesta data.' });
    expect(cancel.status).toBe(200);
  });

  it('lista os vinculos para o gestor autenticado', async () => {
    const context = app('gestor_escala');
    const response = await request(context.app).get('/api/v1/gestao-escalas/vinculos');
    expect(response.status).toBe(200);
    expect(response.body.data[0].familiaNome).toBe('Familia Souza');
  });

  it('permite ao gestor convidar um profissional para um espaco existente', async () => {
    const context = app('gestor_escala');
    const response = await request(context.app).post('/api/v1/gestao-escalas/convites').send({
      espacoId: '2237c90e-c84b-41db-90f9-1db0ae98ecf4',
      profissionalId: '08843cf4-2b4a-482c-80da-33d2ea1d1da5',
    });
    expect(response.status).toBe(201);
    expect(response.body.data.status).toBe('convite_enviado');
    expect(context.service.criarConvite).toHaveBeenCalled();
  });

  it('impede a familia de usar a rota operacional do gestor', async () => {
    const context = app('familia');
    const response = await request(context.app).post('/api/v1/gestao-escalas/convites').send({
      espacoId: '2237c90e-c84b-41db-90f9-1db0ae98ecf4',
      profissionalId: '08843cf4-2b4a-482c-80da-33d2ea1d1da5',
    });
    expect(response.status).toBe(403);
    expect(context.service.criarConvite).not.toHaveBeenCalled();
  });

  it('permite marcar um espaco como nao necessario no fechamento', async () => {
    const context = app('gestor_escala');
    const response = await request(context.app)
      .patch('/api/v1/gestao-escalas/fechamento/2237c90e-c84b-41db-90f9-1db0ae98ecf4/necessidade')
      .send({ necessario: false });
    expect(response.status).toBe(200);
    expect(context.service.atualizarNecessidade).toHaveBeenCalledWith(
      expect.anything(),
      'access-token',
      '2237c90e-c84b-41db-90f9-1db0ae98ecf4',
      false,
    );
  });

  it('registra a disponibilidade como convites ainda nao confirmados', async () => {
    const context = app('gestor_escala');
    const response = await request(context.app)
      .post('/api/v1/gestao-escalas/disponibilidades')
      .send({
        pagadorId: '83fe274c-3043-4c97-b96c-886f9e430925',
        mes: '2026-08-01',
        profissionalId: '08843cf4-2b4a-482c-80da-33d2ea1d1da5',
        textoResposta: 'Posso dia 5 e dia 7.',
        espacoIds: ['2237c90e-c84b-41db-90f9-1db0ae98ecf4'],
      });
    expect(response.status).toBe(201);
    expect(response.body.data.status).toBe('convites_nao_confirmados');
  });

  it('permite ao gestor consultar a auditoria por periodo', async () => {
    const context = app('gestor_escala');
    const response = await request(context.app)
      .get('/api/v1/gestao-escalas/auditoria')
      .query({ inicio: '2026-08-01', fim: '2026-08-31' });
    expect(response.status).toBe(200);
    expect(context.service.listarAuditoria).toHaveBeenCalled();
  });
});
