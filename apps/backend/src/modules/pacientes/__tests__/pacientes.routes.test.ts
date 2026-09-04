import type { Paciente, Usuario } from '@quero-cuidar/shared';
import express, { type RequestHandler } from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { errorHandler } from '../../../shared/middlewares/error-handler';
import { createPacientesRoutes } from '../pacientes.routes';
import { PacientesService } from '../pacientes.service';
import type { PacientesServiceContract } from '../pacientes.types';

const usuario: Usuario = {
  id: 'd7d7308f-29b6-4c7a-8f76-60f63f17dc71',
  email: 'familia@example.com',
  tipo: 'familia',
  perfilCompleto: true,
  emailVerificado: true,
  mfaAtivo: false,
};

const input = {
  nomeCompleto: 'Maria de Souza',
  cpf: '52998224725',
  rg: 'MG1234567',
  dataNascimento: '1940-05-10',
  sexo: 'feminino' as const,
  cep: '01001000',
  logradouro: 'Praca da Se',
  numero: '1',
  complemento: '',
  bairro: 'Se',
  cidade: 'Sao Paulo',
  uf: 'SP',
  motivoCuidado: 'Necessita de companhia durante o dia.',
  diagnostico: '',
  peso: 70,
  altura: 1.65,
  planoSaude: '',
  medicoAssistente: '',
  alergias: '',
  medicamentosUso: '',
  responsavelNome: 'Ana de Souza',
  responsavelParentesco: 'Filha',
  contatoEmergencia1Nome: 'Ana de Souza',
  contatoEmergencia1Telefone: '11999999999',
  contatoEmergencia2Nome: '',
  contatoEmergencia2Telefone: '',
};

const paciente: Paciente = {
  ...input,
  id: 'd4858cf2-9620-43dd-b7d8-e5b572d353f0',
  familiaId: usuario.id,
  latitude: -23.55052,
  longitude: -46.63331,
  imc: 25.71,
  tipoProntuario: 'tipo1',
  fotoUrl: null,
  criadoEm: '2026-07-15T12:00:00.000Z',
  atualizadoEm: '2026-07-15T12:00:00.000Z',
};

const transferencia = {
  id: '7bbffb59-bb2c-45a3-a2bf-b5f068b035f6',
  pacienteId: paciente.id,
  familiaOrigemId: usuario.id,
  familiaDestinoId: '03c2dd96-3a55-4cc8-b760-c8461a32d816',
  pacienteNome: paciente.nomeCompleto,
  familiaOrigemNome: 'Ana de Souza',
  motivo: 'Mudanca consentida da responsabilidade familiar.',
  status: 'pendente' as const,
  criadoEm: '2026-07-27T12:00:00.000Z',
  expiraEm: '2026-08-03T12:00:00.000Z',
  respondidoEm: null,
};

function createService(): PacientesServiceContract {
  return {
    listarTransferencias: vi.fn(async () => []),
    solicitarTransferencia: vi.fn(async () => transferencia),
    responderTransferencia: vi.fn(async () => ({ ...transferencia, status: 'aceita' as const })),
    cancelarTransferencia: vi.fn(async () => ({
      ...transferencia,
      status: 'cancelada' as const,
    })),
    criar: vi.fn(async () => paciente),
    listar: vi.fn(async () => [paciente]),
    buscar: vi.fn(async () => paciente),
    atualizar: vi.fn(async () => paciente),
    excluir: vi.fn(async () => undefined),
    solicitarUploadFoto: vi.fn(async () => ({
      bucket: 'fotos-pacientes' as const,
      path: `${usuario.id}/${paciente.id}/foto.jpg`,
      token: 'upload-token',
    })),
    confirmarFoto: vi.fn(async () => ({ ...paciente, fotoUrl: 'https://signed.test/foto.jpg' })),
    removerFoto: vi.fn(async () => ({ ...paciente, fotoUrl: null })),
    listarMedicoes: vi.fn(async () => []),
    criarMedicao: vi.fn(async () => ({
      id: '66cb5ba1-bfee-41ce-b6ef-b6cb51737efe',
      pacienteId: paciente.id,
      medidaEm: '2026-07-27',
      peso: 70,
      altura: 1.65,
      observacoes: '',
      criadoEm: '2026-07-27T12:00:00.000Z',
    })),
    excluirMedicao: vi.fn(async () => undefined),
  };
}

const authenticate: RequestHandler = (_req, res, next) => {
  res.locals.usuario = usuario;
  res.locals.accessToken = 'access-token-teste';
  next();
};

function createTestApp(service: PacientesServiceContract) {
  const app = express();
  app.use(express.json());
  app.use('/api/v1', createPacientesRoutes(service, authenticate));
  app.use(errorHandler);
  return app;
}

describe('rotas de clientes assistidos', () => {
  let service: PacientesServiceContract;

  beforeEach(() => {
    service = createService();
  });

  it('cria um cliente assistido com dados normalizados', async () => {
    const response = await request(createTestApp(service))
      .post('/api/v1/pacientes')
      .send({ ...input, cpf: '529.982.247-25', cep: '01001-000' });

    expect(response.status).toBe(201);
    expect(response.body.data.id).toBe(paciente.id);
    expect(service.criar).toHaveBeenCalledWith(
      usuario,
      'access-token-teste',
      expect.objectContaining({ cpf: '52998224725', cep: '01001000' }),
    );
  });

  it('lista somente por meio do contexto da familia autenticada', async () => {
    const response = await request(createTestApp(service)).get('/api/v1/pacientes');

    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(1);
    expect(service.listar).toHaveBeenCalledWith(usuario, 'access-token-teste');
  });

  it('solicita, lista e responde uma transferencia consentida', async () => {
    const app = createTestApp(service);
    const creation = await request(app)
      .post(`/api/v1/pacientes/${paciente.id}/transferencias`)
      .send({
        emailDestino: 'destino@example.com',
        motivo: transferencia.motivo,
      });
    expect(creation.status).toBe(201);
    expect((await request(app).get('/api/v1/pacientes-transferencias')).status).toBe(200);
    const response = await request(app)
      .post(`/api/v1/pacientes-transferencias/${transferencia.id}/responder`)
      .send({ aceitar: true });
    expect(response.status).toBe(200);
    expect(service.responderTransferencia).toHaveBeenCalledWith(
      usuario,
      'access-token-teste',
      transferencia.id,
      true,
    );
  });

  it('realiza exclusao logica pelo identificador validado', async () => {
    const response = await request(createTestApp(service)).delete(
      `/api/v1/pacientes/${paciente.id}`,
    );

    expect(response.status).toBe(204);
    expect(service.excluir).toHaveBeenCalledWith(usuario, 'access-token-teste', paciente.id);
  });

  it('recusa um identificador invalido antes de consultar o servico', async () => {
    const response = await request(createTestApp(service)).get('/api/v1/pacientes/invalido');

    expect(response.status).toBe(400);
    expect(service.buscar).not.toHaveBeenCalled();
  });

  it('prepara, confirma e remove a foto privada do cliente assistido', async () => {
    const app = createTestApp(service);
    const upload = await request(app)
      .post(`/api/v1/pacientes/${paciente.id}/foto/upload-url`)
      .send({ mimeType: 'image/jpeg', tamanhoBytes: 1024 });
    expect(upload.status).toBe(200);
    expect(upload.body.data.bucket).toBe('fotos-pacientes');

    const path = `${usuario.id}/${paciente.id}/foto.jpg`;
    const confirmation = await request(app)
      .post(`/api/v1/pacientes/${paciente.id}/foto/confirmar`)
      .send({ mimeType: 'image/jpeg', tamanhoBytes: 1024, path });
    expect(confirmation.body.data.fotoUrl).toContain('signed.test');
    expect(service.confirmarFoto).toHaveBeenCalledWith(
      usuario,
      'access-token-teste',
      paciente.id,
      expect.objectContaining({ path }),
    );

    const removal = await request(app).delete(`/api/v1/pacientes/${paciente.id}/foto`);
    expect(removal.status).toBe(200);
    expect(removal.body.data.fotoUrl).toBeNull();
  });

  it('lista, registra e exclui medicoes do cliente assistido', async () => {
    const app = createTestApp(service);
    const list = await request(app).get(`/api/v1/pacientes/${paciente.id}/medicoes`);
    expect(list.status).toBe(200);
    expect(service.listarMedicoes).toHaveBeenCalledWith(usuario, 'access-token-teste', paciente.id);

    const creation = await request(app)
      .post(`/api/v1/pacientes/${paciente.id}/medicoes`)
      .send({ medidaEm: '2026-07-27', peso: 69.5, observacoes: 'Após o café.' });
    expect(creation.status).toBe(201);
    expect(creation.body.data.peso).toBe(70);
    expect(service.criarMedicao).toHaveBeenCalledWith(usuario, 'access-token-teste', paciente.id, {
      medidaEm: '2026-07-27',
      peso: 69.5,
      observacoes: 'Após o café.',
    });

    const medicaoId = creation.body.data.id as string;
    const removal = await request(app).delete(
      `/api/v1/pacientes/${paciente.id}/medicoes/${medicaoId}`,
    );
    expect(removal.status).toBe(204);
    expect(service.excluirMedicao).toHaveBeenCalledWith(
      usuario,
      'access-token-teste',
      paciente.id,
      medicaoId,
    );
  });

  it('recusa medicao sem peso nem altura antes do servico', async () => {
    const response = await request(createTestApp(service))
      .post(`/api/v1/pacientes/${paciente.id}/medicoes`)
      .send({ medidaEm: '2026-07-27' });

    expect(response.status).toBe(400);
    expect(service.criarMedicao).not.toHaveBeenCalled();
  });
});

describe('acesso aos clientes assistidos', () => {
  it('impede o gerenciamento por uma conta profissional', async () => {
    const profissional: Usuario = { ...usuario, tipo: 'cuidador' };
    const service = new PacientesService({
      localizar: vi.fn(async () => ({ latitude: 0, longitude: 0 })),
    });

    await expect(service.listar(profissional, 'access-token-teste')).rejects.toMatchObject({
      code: 'ACESSO_NEGADO',
      statusCode: 403,
    });
  });
});
