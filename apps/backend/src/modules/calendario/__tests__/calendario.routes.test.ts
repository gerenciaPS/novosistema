import type { CalendarioAssistencia, EscalaAssistencia, Usuario } from '@quero-cuidar/shared';
import express, { type RequestHandler } from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

import { errorHandler } from '../../../shared/middlewares/error-handler';
import { createCalendarioRoutes } from '../calendario.routes';
import type { CalendarioServiceContract } from '../calendario.types';

const familia: Usuario = {
  id: 'd7d7308f-29b6-4c7a-8f76-60f63f17dc71',
  email: 'familia@example.com',
  tipo: 'familia',
  perfilCompleto: true,
  emailVerificado: true,
  mfaAtivo: false,
};
const pacienteId = '690a5dde-a2b4-4cdd-af2e-7e0cd4e4a816';
const escalaId = '140d8909-ab1f-4b20-810d-82f9316f913f';
const escala: EscalaAssistencia = {
  id: escalaId,
  pacienteId,
  nome: '12x36 diurna',
  tipo: 'doze_trinta_seis_diurna_um',
  dataInicio: '2026-08-01',
  dataFim: '2026-08-08',
  status: 'ativa',
  configuracao: {},
  quantidadeEspacos: 8,
};
const resposta: CalendarioAssistencia = {
  paciente: { id: pacienteId, nome: 'Maria Assistida' },
  inicio: '2026-07-01T03:00:00.000Z',
  fim: '2026-08-01T03:00:00.000Z',
  fusoHorario: 'America/Sao_Paulo',
  visao: 'mes',
  escalas: [],
  espacos: [],
  plantoes: [],
  resumo: {
    quantidadeEspacos: 0,
    quantidadePlantoes: 0,
    quantidadeVagos: 0,
    quantidadeConfirmados: 0,
    quantidadeFamiliares: 0,
    quantidadeDesativados: 0,
    quantidadeFolgas: 0,
    totalHoras: 0,
    horasConfirmadas: 0,
    valorPrevisto: 0,
    valorPago: 0,
    valorPendente: 0,
    valorEstornado: 0,
    porProfissional: [],
  },
  coberturaPlanejadaDisponivel: true,
};

function serviceMock(): CalendarioServiceContract {
  return {
    buscarPreferenciaValores: vi.fn(async () => ({ exibirValores: 'sob_demanda' as const })),
    atualizarPreferenciaValores: vi.fn(async (_usuario, _token, input) => input),
    previsualizarEscala: vi.fn(),
    buscar: vi.fn(async () => resposta),
    criarEscala: vi.fn(),
    buscarEscala: vi.fn(),
    atualizarEscala: vi.fn(),
    encerrarEscala: vi.fn(),
    ativarEscala: vi.fn(),
    excluirEscala: vi.fn(),
    escalarFamiliar: vi.fn(),
    removerFamiliar: vi.fn(),
    desativar: vi.fn(),
    reativar: vi.fn(),
    atualizarObservacao: vi.fn(),
    atualizarHorario: vi.fn(),
  } as unknown as CalendarioServiceContract;
}

const authenticate: RequestHandler = (_req, res, next) => {
  res.locals.usuario = familia;
  res.locals.accessToken = 'token-familia';
  next();
};

function app(service: CalendarioServiceContract) {
  const instance = express();
  instance.use(express.json());
  instance.use('/api/v1', createCalendarioRoutes(service, authenticate));
  instance.use(errorHandler);
  return instance;
}

describe('rotas do calendario', () => {
  it('gera previa autenticada antes de criar uma cobertura', async () => {
    const service = serviceMock();
    vi.mocked(service.previsualizarEscala).mockResolvedValue({
      acao: 'substituir_por_24h',
      quantidadeEspacos: 4,
      quantidadeAtivos: 4,
      quantidadeFolgas: 0,
      totalHoras: 48,
      valorPrevisto: 800,
      escalasImpactadas: [],
      quantidadePlantoesImpactados: 0,
      podeConfirmar: true,
      mensagem: 'Confirmar substituição',
      escalaComplementarId: null,
    });
    const result = await request(app(service))
      .post(`/api/v1/pacientes/${pacienteId}/escalas/previa`)
      .send({
        tipo: 'vinte_quatro_horas',
        dataInicio: '2026-08-01',
        dataFim: '2026-08-02',
      });
    expect(result.status).toBe(200);
    expect(result.body.data.acao).toBe('substituir_por_24h');
    expect(service.previsualizarEscala).toHaveBeenCalledWith(
      familia,
      'token-familia',
      pacienteId,
      expect.objectContaining({ tipo: 'vinte_quatro_horas', escalasSubstituir: [] }),
    );
  });

  it('valida o intervalo e repassa contexto autenticado ao servico', async () => {
    const service = serviceMock();
    const result = await request(app(service)).get(
      `/api/v1/pacientes/${pacienteId}/calendario?inicio=2026-07-01T00%3A00%3A00-03%3A00&fim=2026-08-01T00%3A00%3A00-03%3A00&visao=mes`,
    );
    expect(result.status).toBe(200);
    expect(result.body.data.paciente.nome).toBe('Maria Assistida');
    expect(service.buscar).toHaveBeenCalledWith(
      familia,
      'token-familia',
      pacienteId,
      expect.objectContaining({ visao: 'mes' }),
    );
  });

  it('recusa intervalo invalido antes de consultar o servico', async () => {
    const service = serviceMock();
    const result = await request(app(service)).get(
      `/api/v1/pacientes/${pacienteId}/calendario?inicio=2026-08-01T00%3A00%3A00-03%3A00&fim=2026-07-01T00%3A00%3A00-03%3A00`,
    );
    expect(result.status).toBe(400);
    expect(service.buscar).not.toHaveBeenCalled();
  });

  it('carrega e atualiza a escala inteira pela rota de edicao', async () => {
    const service = serviceMock();
    vi.mocked(service.buscarEscala).mockResolvedValue(escala);
    vi.mocked(service.atualizarEscala).mockResolvedValue(escala);

    const detalhe = await request(app(service)).get(
      `/api/v1/pacientes/${pacienteId}/escalas/${escalaId}`,
    );
    expect(detalhe.status).toBe(200);
    expect(detalhe.body.data.quantidadeEspacos).toBe(8);

    const atualizar = await request(app(service))
      .put(`/api/v1/pacientes/${pacienteId}/escalas/${escalaId}`)
      .send({
        tipo: 'doze_trinta_seis_diurna_um',
        dataInicio: '2026-08-01',
        dataFim: '2026-08-08',
        horarioDiurnoInicio: '07:00',
        horarioDiurnoFim: '19:00',
        horarioNoturnoInicio: '19:00',
        horarioNoturnoFim: '07:00',
        horarioInicio: '08:00',
        horarioFim: '16:00',
        valorEstimado: 300,
        diasSemana: [],
        intervaloSemanas: 1,
      });
    expect(atualizar.status, JSON.stringify(atualizar.body)).toBe(200);
    expect(service.atualizarEscala).toHaveBeenCalledWith(
      familia,
      'token-familia',
      pacienteId,
      escalaId,
      expect.objectContaining({ dataInicio: '2026-08-01' }),
    );
  });

  it('encerra uma escala sem apagar o historico', async () => {
    const service = serviceMock();
    vi.mocked(service.encerrarEscala).mockResolvedValue({ id: escalaId });

    const result = await request(app(service)).patch(
      `/api/v1/pacientes/${pacienteId}/escalas/${escalaId}/encerrar`,
    );

    expect(result.status, JSON.stringify(result.body)).toBe(200);
    expect(service.encerrarEscala).toHaveBeenCalledWith(
      familia,
      'token-familia',
      pacienteId,
      escalaId,
    );
  });

  it('ativa uma escala escolhida e permite excluir uma escala encerrada', async () => {
    const service = serviceMock();
    vi.mocked(service.ativarEscala).mockResolvedValue(escala);
    vi.mocked(service.excluirEscala).mockResolvedValue({ id: escalaId });

    const ativar = await request(app(service))
      .patch(`/api/v1/pacientes/${pacienteId}/escalas/${escalaId}/ativar`)
      .send({ dataInicio: '2026-11-16' });
    expect(ativar.status, JSON.stringify(ativar.body)).toBe(200);
    expect(service.ativarEscala).toHaveBeenCalledWith(
      familia,
      'token-familia',
      pacienteId,
      escalaId,
      { dataInicio: '2026-11-16' },
    );

    const excluir = await request(app(service)).delete(
      `/api/v1/pacientes/${pacienteId}/escalas/${escalaId}`,
    );
    expect(excluir.status, JSON.stringify(excluir.body)).toBe(200);
    expect(service.excluirEscala).toHaveBeenCalledWith(
      familia,
      'token-familia',
      pacienteId,
      escalaId,
    );
  });

  it('edita somente o horario do espaco selecionado', async () => {
    const service = serviceMock();
    const espacoId = 'e35ff533-2334-4a36-8bbe-f156c00155d7';
    vi.mocked(service.atualizarHorario).mockResolvedValue({ id: espacoId });

    const result = await request(app(service))
      .patch(`/api/v1/calendario/espacos/${espacoId}/horario`)
      .send({
        inicio: '2026-08-05T08:00:00-03:00',
        fim: '2026-08-05T20:00:00-03:00',
      });

    expect(result.status, JSON.stringify(result.body)).toBe(200);
    expect(service.atualizarHorario).toHaveBeenCalledWith(familia, 'token-familia', espacoId, {
      inicio: '2026-08-05T08:00:00-03:00',
      fim: '2026-08-05T20:00:00-03:00',
    });
  });
});
