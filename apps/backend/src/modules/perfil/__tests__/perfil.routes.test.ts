import type {
  PerfilFamilia,
  PerfilProfissional,
  SalvarPerfilFamiliaBody,
  SalvarPerfilProfissionalBody,
  Usuario,
} from '@quero-cuidar/shared';
import express, { type RequestHandler } from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { errorHandler } from '../../../shared/middlewares/error-handler';
import { createPerfilRoutes } from '../perfil.routes';
import type { PerfilServiceContract } from '../perfil.types';

const usuario: Usuario = {
  id: 'd7d7308f-29b6-4c7a-8f76-60f63f17dc71',
  email: 'familia@example.com',
  tipo: 'familia',
  perfilCompleto: false,
  emailVerificado: true,
  mfaAtivo: false,
};

const input: SalvarPerfilFamiliaBody = {
  nomeCompleto: 'Maria da Silva',
  cpf: '52998224725',
  rg: '123456789',
  dataNascimento: '1985-05-20',
  telefone: '31999999999',
  cep: '30110000',
  logradouro: 'Rua dos Cuidados',
  numero: '120',
  complemento: 'Apto 2',
  bairro: 'Centro',
  cidade: 'Belo Horizonte',
  uf: 'MG',
  nomePai: 'Jose da Silva',
  nomeMae: 'Ana da Silva',
  contatoEmergencia1Nome: 'Carlos da Silva',
  contatoEmergencia1Telefone: '31988888888',
  contatoEmergencia2Nome: 'Lucia da Silva',
  contatoEmergencia2Telefone: '31977777777',
  comoFicouSabendo: 'indicacao',
};

const perfil: PerfilFamilia = { ...input, id: crypto.randomUUID(), usuarioId: usuario.id };

const usuarioProfissional: Usuario = {
  ...usuario,
  email: 'cuidadora@example.com',
  tipo: 'cuidador',
};

const usuarioAdmin: Usuario = {
  ...usuario,
  email: 'admin@example.com',
  tipo: 'admin',
  perfilCompleto: true,
};

const inputProfissional: SalvarPerfilProfissionalBody = {
  tipo: 'cuidador',
  categoriaAtuacao: 'plantao',
  profissao: 'cuidador',
  nomeCompleto: 'Marina Oliveira Santos',
  cpf: '52998224725',
  rg: 'MG1234567',
  dataNascimento: '1990-04-12',
  telefone: '31999999999',
  cep: '30110000',
  logradouro: 'Rua dos Cuidados',
  numero: '120',
  complemento: '',
  bairro: 'Centro',
  cidade: 'Belo Horizonte',
  uf: 'MG',
  formacao: 'Curso profissional de cuidado de idosos',
  experienciaAnos: 5,
  experienciaProfissional:
    'Atuacao em cuidado domiciliar, apoio nas atividades diarias e comunicacao com familiares.',
  locaisTrabalho: ['Residencia particular'],
  casosClinicos: ['Demencia'],
  cursos: ['Primeiros socorros'],
  referenciasProfissionais: [
    {
      nome: 'Ana Souza',
      vinculo: 'Supervisora',
      telefone: '31988887777',
      email: '',
    },
  ],
  bio: 'Profissional dedicada ao cuidado humanizado, com experiencia em acompanhamento diario e apoio integral as familias.',
  modoTrabalho:
    'Organizo a rotina em conjunto com a familia, registro as atividades e mantenho comunicacao clara.',
  valorHora: 45,
  raioAtuacaoKm: 30,
  disponibilidade: [{ dia: 'segunda', inicio: '08:00', fim: '18:00' }],
};

const perfilProfissional: PerfilProfissional = {
  ...inputProfissional,
  id: crypto.randomUUID(),
  usuarioId: usuarioProfissional.id,
  email: usuarioProfissional.email,
  fotoUrl: null,
  videoApresentacaoUrl: null,
  perfilCompleto: false,
  participaPlantoes: true,
  documentosEnviados: [],
  documentos: [],
  pendencias: ['foto_ao_vivo', 'video_apresentacao', 'documentos'],
};

function createService(): PerfilServiceContract {
  return {
    buscarCep: vi.fn(async (cep) => ({
      cep,
      logradouro: 'Praca da Se',
      bairro: 'Se',
      cidade: 'Sao Paulo',
      uf: 'SP',
    })),
    getPerfil: vi.fn(async () => perfil),
    getStatus: vi.fn<PerfilServiceContract['getStatus']>(() => ({
      tipo: 'familia',
      perfilCompleto: false,
      proximaEtapa: 'perfil_familia',
    })),
    salvarFamilia: vi.fn(async () => perfil),
    salvarProfissional: vi.fn(async () => perfilProfissional),
    solicitarUpload: vi.fn(async () => ({
      bucket: 'fotos-perfil' as const,
      path: `${usuarioProfissional.id}/foto/teste.jpg`,
      token: 'signed-upload-token-with-enough-length',
    })),
    confirmarUpload: vi.fn(async () => perfilProfissional),
    listarVerificacoes: vi.fn(async () => []),
    revisarDocumento: vi.fn(async (_usuario, _token, id, review) => ({
      id,
      status: review.status,
    })),
  };
}

const authenticate: RequestHandler = (req, res, next) => {
  const token = req.headers.authorization?.replace('Bearer ', '') ?? 'family';
  res.locals.usuario =
    token === 'professional' ? usuarioProfissional : token === 'admin' ? usuarioAdmin : usuario;
  res.locals.accessToken = token;
  next();
};

function createTestApp(service: PerfilServiceContract) {
  const app = express();
  app.use(express.json());
  app.use('/api/v1', createPerfilRoutes(service, authenticate));
  app.use(errorHandler);
  return app;
}

describe('rotas de perfil', () => {
  let service: PerfilServiceContract;

  beforeEach(() => {
    service = createService();
  });

  it('retorna a proxima etapa do onboarding', async () => {
    const response = await request(createTestApp(service)).get('/api/v1/perfil/status');

    expect(response.status).toBe(200);
    expect(response.body.data.proximaEtapa).toBe('perfil_familia');
  });

  it('consulta o endereco de um CEP valido', async () => {
    const response = await request(createTestApp(service)).get('/api/v1/perfil/cep/01001000');

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({ cidade: 'Sao Paulo', uf: 'SP' });
    expect(service.buscarCep).toHaveBeenCalledWith('01001000');
  });

  it('normaliza e salva um perfil familiar valido', async () => {
    const response = await request(createTestApp(service))
      .post('/api/v1/perfil/familia')
      .send({ ...input, cpf: '529.982.247-25', telefone: '(31) 99999-9999' });

    expect(response.status).toBe(200);
    expect(service.salvarFamilia).toHaveBeenCalledWith(
      usuario,
      'family',
      expect.objectContaining({ cpf: '52998224725', telefone: '31999999999' }),
    );
  });

  it('recusa CPF invalido antes de chamar o servico', async () => {
    const response = await request(createTestApp(service))
      .post('/api/v1/perfil/familia')
      .send({ ...input, cpf: '111.111.111-11' });

    expect(response.status).toBe(400);
    expect(service.salvarFamilia).not.toHaveBeenCalled();
  });

  it('salva os dados iniciais de um perfil profissional autenticado', async () => {
    const response = await request(createTestApp(service))
      .post('/api/v1/perfil/profissional')
      .set('Authorization', 'Bearer professional')
      .send({ ...inputProfissional, cpf: '529.982.247-25' });

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      tipo: 'cuidador',
      perfilCompleto: false,
      pendencias: ['foto_ao_vivo', 'video_apresentacao', 'documentos'],
    });
    expect(service.salvarProfissional).toHaveBeenCalledWith(
      usuarioProfissional,
      'professional',
      expect.objectContaining({ cpf: '52998224725', tipo: 'cuidador' }),
    );
  });

  it('gera ticket assinado para foto profissional valida', async () => {
    const response = await request(createTestApp(service))
      .post('/api/v1/perfil/midias/upload-url')
      .set('Authorization', 'Bearer professional')
      .send({ tipo: 'foto_ao_vivo', mimeType: 'image/jpeg', tamanhoBytes: 500_000 });

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({ bucket: 'fotos-perfil' });
    expect(service.solicitarUpload).toHaveBeenCalledWith(
      usuarioProfissional,
      'professional',
      expect.objectContaining({ tipo: 'foto_ao_vivo' }),
    );
  });

  it('recusa ticket de video com menos de um minuto', async () => {
    const response = await request(createTestApp(service))
      .post('/api/v1/perfil/midias/upload-url')
      .set('Authorization', 'Bearer professional')
      .send({
        tipo: 'video_apresentacao',
        mimeType: 'video/webm',
        tamanhoBytes: 2_000_000,
        duracaoSegundos: 30,
      });

    expect(response.status).toBe(400);
    expect(service.solicitarUpload).not.toHaveBeenCalled();
  });

  it('lista a fila de verificacao para o administrador autenticado', async () => {
    const response = await request(createTestApp(service))
      .get('/api/v1/perfil/verificacoes')
      .set('Authorization', 'Bearer admin');

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual([]);
    expect(service.listarVerificacoes).toHaveBeenCalledWith(usuarioAdmin, 'admin');
  });

  it('valida o motivo antes de rejeitar um documento', async () => {
    const documentoId = crypto.randomUUID();
    const response = await request(createTestApp(service))
      .post(`/api/v1/perfil/verificacoes/${documentoId}/revisar`)
      .set('Authorization', 'Bearer admin')
      .send({ status: 'rejeitado', motivo: 'curto' });

    expect(response.status).toBe(400);
    expect(service.revisarDocumento).not.toHaveBeenCalled();
  });

  it('aprova um documento pela rota administrativa', async () => {
    const documentoId = crypto.randomUUID();
    const response = await request(createTestApp(service))
      .post(`/api/v1/perfil/verificacoes/${documentoId}/revisar`)
      .set('Authorization', 'Bearer admin')
      .send({ status: 'aprovado' });

    expect(response.status).toBe(200);
    expect(service.revisarDocumento).toHaveBeenCalledWith(usuarioAdmin, 'admin', documentoId, {
      status: 'aprovado',
      motivo: '',
    });
  });
});
