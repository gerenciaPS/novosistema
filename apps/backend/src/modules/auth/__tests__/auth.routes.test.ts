import type { LoginBody, RedefinirSenhaBody, RegistrarBody, Usuario } from '@quero-cuidar/shared';
import express from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { errorHandler } from '../../../shared/middlewares/error-handler';
import { createAuthRoutes, REFRESH_COOKIE_NAME } from '../auth.routes';
import type { AuthResultWithRefresh, AuthServiceContract } from '../auth.types';

const usuario: Usuario = {
  id: 'd7d7308f-29b6-4c7a-8f76-60f63f17dc71',
  email: 'familia@example.com',
  tipo: 'familia',
  perfilCompleto: false,
  emailVerificado: true,
  mfaAtivo: false,
};

const session: AuthResultWithRefresh = {
  mfaRequired: false,
  accessToken: 'access-token',
  refreshToken: 'refresh-token',
  expiresIn: 3600,
  usuario,
};

function createFakeService(): AuthServiceContract {
  return {
    register: vi.fn(async () => ({ usuarioId: usuario.id, mensagem: 'Conta criada.' })),
    verifyEmail: vi.fn(async () => ({ mensagem: 'Email confirmado.' })),
    resendVerification: vi.fn(async () => ({ mensagem: 'Email reenviado.' })),
    login: vi.fn(async () => session),
    refresh: vi.fn(async () => session),
    logout: vi.fn(async () => undefined),
    requestPasswordReset: vi.fn(async () => ({ mensagem: 'Email enviado.' })),
    resetPassword: vi.fn(async () => ({ mensagem: 'Senha redefinida.' })),
    authenticate: vi.fn(async () => usuario),
    startMfa: vi.fn(async () => ({
      factorId: 'c9ca50a8-e723-4851-92d8-35bca66b76f7',
      qrCode: 'data:image/svg+xml;utf-8,svg',
      segredo: 'SEGREDOTOTP',
      uri: 'otpauth://totp/QueroCuidar',
    })),
    verifyMfa: vi.fn(async () => session),
    disableMfa: vi.fn(async () => ({ mensagem: 'MFA desativado.' })),
    generateMfaRecoveryCodes: vi.fn(async () => ({
      codigos: Array.from({ length: 10 }, (_, index) => `ABCD-EFGH-JK${index + 2}N`),
    })),
    recoverMfa: vi.fn(async () => ({ mensagem: 'MFA removido.' })),
  };
}

function createTestApp(service: AuthServiceContract) {
  const app = express();
  app.use(express.json());
  app.use('/api/v1', createAuthRoutes(service));
  app.use(errorHandler);
  return app;
}

describe('rotas de autenticacao', () => {
  let service: AuthServiceContract;

  beforeEach(() => {
    service = createFakeService();
  });

  it('registra uma conta com payload validado', async () => {
    const response = await request(createTestApp(service)).post('/api/v1/auth/registrar').send({
      email: '  FAMILIA@example.com ',
      senha: 'Senha@Forte1',
      tipo: 'familia',
      aceiteTermos: true,
    });

    expect(response.status).toBe(201);
    expect(service.register).toHaveBeenCalledWith(
      expect.objectContaining<Partial<RegistrarBody>>({ email: 'familia@example.com' }),
    );
  });

  it('mantem o refresh token apenas no cookie HttpOnly', async () => {
    const response = await request(createTestApp(service))
      .post('/api/v1/auth/login')
      .send({
        email: usuario.email,
        senha: 'Senha@Forte1',
      } satisfies LoginBody);

    expect(response.status).toBe(200);
    expect(response.body.data.mfaRequired).toBe(false);
    expect(response.body.data.accessToken).toBe('access-token');
    expect(response.body.data.refreshToken).toBeUndefined();
    expect(response.headers['set-cookie']?.[0]).toContain(`${REFRESH_COOKIE_NAME}=refresh-token`);
    expect(response.headers['set-cookie']?.[0]).toContain('HttpOnly');
    expect(response.headers['set-cookie']?.[0]).toContain('SameSite=Strict');
  });

  it('recusa refresh sem cookie', async () => {
    const response = await request(createTestApp(service)).post('/api/v1/auth/refresh');
    expect(response.status).toBe(401);
    expect(service.refresh).not.toHaveBeenCalled();
  });

  it('retorna somente o usuario autenticado em /me', async () => {
    const response = await request(createTestApp(service))
      .get('/api/v1/auth/me')
      .set('Authorization', 'Bearer access-token');

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual(usuario);
    expect(service.authenticate).toHaveBeenCalledWith('access-token');
  });

  it('valida a nova senha antes de chamar o servico', async () => {
    const response = await request(createTestApp(service))
      .post('/api/v1/auth/redefinir-senha')
      .send({ tokenHash: 'x'.repeat(32), senha: 'fraca' } satisfies RedefinirSenhaBody);

    expect(response.status).toBe(400);
    expect(service.resetPassword).not.toHaveBeenCalled();
  });

  it('retorna desafio sem liberar o usuario quando MFA e necessario', async () => {
    vi.mocked(service.login).mockResolvedValueOnce({
      mfaRequired: true,
      accessToken: 'access-token-aal1',
      refreshToken: 'refresh-token-aal1',
      expiresIn: 3600,
      factorId: 'c9ca50a8-e723-4851-92d8-35bca66b76f7',
    });

    const response = await request(createTestApp(service)).post('/api/v1/auth/login').send({
      email: usuario.email,
      senha: 'Senha@Forte1',
    });

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      mfaRequired: true,
      factorId: 'c9ca50a8-e723-4851-92d8-35bca66b76f7',
    });
    expect(response.body.data.usuario).toBeUndefined();
    expect(response.headers['set-cookie']?.[0]).toContain(
      `${REFRESH_COOKIE_NAME}=refresh-token-aal1`,
    );
  });

  it('confirma MFA com bearer, refresh cookie e codigo validado', async () => {
    const response = await request(createTestApp(service))
      .post('/api/v1/auth/mfa/verificar')
      .set('Authorization', 'Bearer access-token-aal1')
      .set('Cookie', `${REFRESH_COOKIE_NAME}=refresh-token-aal1`)
      .send({
        factorId: 'c9ca50a8-e723-4851-92d8-35bca66b76f7',
        codigo: '123456',
      });

    expect(response.status).toBe(200);
    expect(service.verifyMfa).toHaveBeenCalledWith('access-token-aal1', 'refresh-token-aal1', {
      factorId: 'c9ca50a8-e723-4851-92d8-35bca66b76f7',
      codigo: '123456',
    });
    expect(response.body.data.mfaRequired).toBe(false);
  });

  it('inicia MFA apenas com uma sessao completa', async () => {
    const response = await request(createTestApp(service))
      .post('/api/v1/auth/mfa/iniciar')
      .set('Authorization', 'Bearer access-token')
      .set('Cookie', `${REFRESH_COOKIE_NAME}=refresh-token`);

    expect(response.status).toBe(200);
    expect(service.startMfa).toHaveBeenCalledWith('access-token', 'refresh-token');
    expect(response.body.data.factorId).toBe('c9ca50a8-e723-4851-92d8-35bca66b76f7');
  });

  it('gera codigos de recuperacao apenas para sessao autenticada', async () => {
    const response = await request(createTestApp(service))
      .post('/api/v1/auth/mfa/codigos-recuperacao')
      .set('Authorization', 'Bearer access-token');

    expect(response.status).toBe(200);
    expect(response.body.data.codigos).toHaveLength(10);
    expect(service.generateMfaRecoveryCodes).toHaveBeenCalledWith('access-token');
  });

  it('recupera MFA com codigo validado e limpa o cookie', async () => {
    const response = await request(createTestApp(service))
      .post('/api/v1/auth/mfa/recuperar')
      .set('Authorization', 'Bearer access-token-aal1')
      .set('Cookie', `${REFRESH_COOKIE_NAME}=refresh-token-aal1`)
      .send({ codigoRecuperacao: 'ABCD-EFGH-JKMN' });

    expect(response.status).toBe(200);
    expect(service.recoverMfa).toHaveBeenCalledWith('access-token-aal1', 'refresh-token-aal1', {
      codigoRecuperacao: 'ABCD-EFGH-JKMN',
    });
    expect(response.headers['set-cookie']?.[0]).toContain(`${REFRESH_COOKIE_NAME}=;`);
  });
});
