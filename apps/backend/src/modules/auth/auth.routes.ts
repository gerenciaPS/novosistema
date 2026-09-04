import {
  ERROR_CODES,
  EmailBodySchema,
  LoginBodySchema,
  MfaRecoverBodySchema,
  MfaVerificarBodySchema,
  RedefinirSenhaBodySchema,
  RegistrarBodySchema,
  VerificarEmailQuerySchema,
  type AuthResult,
  type Usuario,
} from '@quero-cuidar/shared';
import cookieParser from 'cookie-parser';
import { Router, type CookieOptions, type Response } from 'express';

import { env } from '../../config/env';
import { AppError } from '../../shared/errors/app-error';
import { asyncRoute } from '../../shared/utils/async-route';
import { authenticateRequest, getBearerToken } from './auth.middleware';
import { loginRateLimit, recoveryRateLimit, registerRateLimit } from './auth-rate-limit';
import { AuthService } from './auth.service';
import type { AuthResultWithRefresh, AuthServiceContract } from './auth.types';

export const REFRESH_COOKIE_NAME = 'qc_refresh';
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60_000;

const refreshCookieOptions: CookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === 'production',
  sameSite: 'strict',
  path: '/api/v1/auth',
};

function setRefreshCookie(res: Response, refreshToken: string) {
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, {
    ...refreshCookieOptions,
    maxAge: SEVEN_DAYS_MS,
  });
}

function clearRefreshCookie(res: Response) {
  res.clearCookie(REFRESH_COOKIE_NAME, refreshCookieOptions);
}

function publicAuthResult(result: AuthResultWithRefresh): AuthResult {
  if (result.mfaRequired) {
    return {
      mfaRequired: true,
      accessToken: result.accessToken,
      expiresIn: result.expiresIn,
      factorId: result.factorId,
    };
  }

  return {
    mfaRequired: false,
    accessToken: result.accessToken,
    expiresIn: result.expiresIn,
    usuario: result.usuario,
  };
}

function requireRefreshToken(refreshToken: string | undefined) {
  if (!refreshToken) {
    throw new AppError(ERROR_CODES.SESSAO_EXPIRADA, 'Sua sessao expirou. Entre novamente.', 401);
  }
  return refreshToken;
}

function requireAccessToken(authorization: string | undefined) {
  const accessToken = getBearerToken(authorization);
  if (!accessToken) {
    throw new AppError(ERROR_CODES.NAO_AUTENTICADO, 'Entre para continuar.', 401);
  }
  return accessToken;
}

export function createAuthRoutes(authService: AuthServiceContract = new AuthService()) {
  const router = Router();
  router.use(cookieParser());

  router.post(
    '/auth/registrar',
    registerRateLimit,
    asyncRoute(async (req, res) => {
      const input = RegistrarBodySchema.parse(req.body);
      res.status(201).json({ data: await authService.register(input) });
    }),
  );

  router.get(
    '/auth/verificar-email',
    asyncRoute(async (req, res) => {
      const input = VerificarEmailQuerySchema.parse(req.query);
      res.json({ data: await authService.verifyEmail(input.token_hash) });
    }),
  );

  router.post(
    '/auth/reenviar-verificacao',
    recoveryRateLimit,
    asyncRoute(async (req, res) => {
      const { email } = EmailBodySchema.parse(req.body);
      res.json({ data: await authService.resendVerification(email) });
    }),
  );

  router.post(
    '/auth/login',
    loginRateLimit,
    asyncRoute(async (req, res) => {
      const result = await authService.login(LoginBodySchema.parse(req.body));
      setRefreshCookie(res, result.refreshToken);
      res.json({ data: publicAuthResult(result) });
    }),
  );

  router.post(
    '/auth/refresh',
    asyncRoute(async (req, res) => {
      const refreshToken = req.cookies[REFRESH_COOKIE_NAME] as string | undefined;
      if (!refreshToken) {
        clearRefreshCookie(res);
        res.status(401).json({
          error: { code: 'SESSAO_EXPIRADA', message: 'Sua sessao expirou. Entre novamente.' },
        });
        return;
      }

      const result = await authService.refresh(refreshToken);
      setRefreshCookie(res, result.refreshToken);
      res.json({ data: publicAuthResult(result) });
    }),
  );

  router.post(
    '/auth/logout',
    asyncRoute(async (req, res) => {
      const accessToken = getBearerToken(req.headers.authorization);
      const refreshToken = req.cookies[REFRESH_COOKIE_NAME] as string | undefined;
      await authService.logout(accessToken, refreshToken);
      clearRefreshCookie(res);
      res.status(204).send();
    }),
  );

  router.post(
    '/auth/esqueci-senha',
    recoveryRateLimit,
    asyncRoute(async (req, res) => {
      const { email } = EmailBodySchema.parse(req.body);
      res.json({ data: await authService.requestPasswordReset(email) });
    }),
  );

  router.post(
    '/auth/redefinir-senha',
    recoveryRateLimit,
    asyncRoute(async (req, res) => {
      const input = RedefinirSenhaBodySchema.parse(req.body);
      clearRefreshCookie(res);
      res.json({ data: await authService.resetPassword(input) });
    }),
  );

  router.get(
    '/auth/me',
    authenticateRequest(authService),
    asyncRoute(async (_req, res) => {
      res.json({ data: res.locals.usuario as Usuario });
    }),
  );

  router.post(
    '/auth/mfa/iniciar',
    authenticateRequest(authService),
    asyncRoute(async (req, res) => {
      const refreshToken = requireRefreshToken(
        req.cookies[REFRESH_COOKIE_NAME] as string | undefined,
      );
      const data = await authService.startMfa(res.locals.accessToken as string, refreshToken);
      res.json({ data });
    }),
  );

  router.post(
    '/auth/mfa/verificar',
    loginRateLimit,
    asyncRoute(async (req, res) => {
      const accessToken = requireAccessToken(req.headers.authorization);
      const refreshToken = requireRefreshToken(
        req.cookies[REFRESH_COOKIE_NAME] as string | undefined,
      );
      const result = await authService.verifyMfa(
        accessToken,
        refreshToken,
        MfaVerificarBodySchema.parse(req.body),
      );
      setRefreshCookie(res, result.refreshToken);
      res.json({ data: publicAuthResult(result) });
    }),
  );

  router.delete(
    '/auth/mfa',
    authenticateRequest(authService),
    asyncRoute(async (req, res) => {
      const refreshToken = requireRefreshToken(
        req.cookies[REFRESH_COOKIE_NAME] as string | undefined,
      );
      const data = await authService.disableMfa(res.locals.accessToken as string, refreshToken);
      clearRefreshCookie(res);
      res.json({ data });
    }),
  );

  router.post(
    '/auth/mfa/codigos-recuperacao',
    authenticateRequest(authService),
    asyncRoute(async (_req, res) => {
      const data = await authService.generateMfaRecoveryCodes(res.locals.accessToken as string);
      res.json({ data });
    }),
  );

  router.post(
    '/auth/mfa/recuperar',
    loginRateLimit,
    asyncRoute(async (req, res) => {
      const accessToken = requireAccessToken(req.headers.authorization);
      const refreshToken = requireRefreshToken(
        req.cookies[REFRESH_COOKIE_NAME] as string | undefined,
      );
      const data = await authService.recoverMfa(
        accessToken,
        refreshToken,
        MfaRecoverBodySchema.parse(req.body),
      );
      clearRefreshCookie(res);
      res.json({ data });
    }),
  );

  return router;
}

export const authRoutes = createAuthRoutes();
