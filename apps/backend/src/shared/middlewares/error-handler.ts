import { ERROR_CODES } from '@quero-cuidar/shared';
import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';

import { logger } from '../../config/logger';
import { AppError } from '../errors/app-error';
import { sanitizeForLog } from '../utils/sanitize-log';

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof ZodError) {
    res.status(400).json({
      error: {
        code: ERROR_CODES.VALIDACAO_FALHOU,
        message: 'Dados inválidos',
        details: error.flatten(),
      },
    });
    return;
  }

  if (error instanceof AppError) {
    res.status(error.statusCode).json({
      error: {
        code: error.code,
        message: error.message,
        details: error.details,
      },
    });
    return;
  }

  logger.error(sanitizeForLog({ error }), 'Erro não tratado');
  res.status(500).json({
    error: {
      code: ERROR_CODES.ERRO_INTERNO,
      message: 'Erro interno',
    },
  });
};
