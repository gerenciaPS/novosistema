import { ERROR_CODES, type TipoUsuario, type Usuario } from '@quero-cuidar/shared';
import type { RequestHandler } from 'express';

import { AppError } from '../../shared/errors/app-error';

export function requireUserTypes(...tipos: TipoUsuario[]): RequestHandler {
  const permitidos = new Set(tipos);
  return (_req, res, next) => {
    const usuario = res.locals.usuario as Usuario | undefined;
    if (!usuario || !permitidos.has(usuario.tipo)) {
      next(new AppError(ERROR_CODES.ACESSO_NEGADO, 'Voce nao tem permissao para esta acao.', 403));
      return;
    }
    next();
  };
}
