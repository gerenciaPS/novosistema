import { ERROR_CODES } from '@quero-cuidar/shared';
import type { RequestHandler } from 'express';

import { AppError } from '../../shared/errors/app-error';
import type { AuthServiceContract } from './auth.types';

export function getBearerToken(authorization: string | undefined) {
  if (!authorization?.startsWith('Bearer ')) return undefined;
  return authorization.slice('Bearer '.length).trim() || undefined;
}

export function authenticateRequest(authService: AuthServiceContract): RequestHandler {
  return (req, res, next) => {
    const accessToken = getBearerToken(req.headers.authorization);
    if (!accessToken) {
      next(new AppError(ERROR_CODES.NAO_AUTENTICADO, 'Entre para continuar.', 401));
      return;
    }

    void authService
      .authenticate(accessToken)
      .then((usuario) => {
        res.locals.usuario = usuario;
        res.locals.accessToken = accessToken;
        next();
      })
      .catch(next);
  };
}
