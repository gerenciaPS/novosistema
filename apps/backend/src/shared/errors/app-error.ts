import { ERROR_CODES, type ErrorCode } from '@quero-cuidar/shared';

export class AppError extends Error {
  public readonly code: ErrorCode;
  public readonly statusCode: number;
  public readonly details?: unknown;

  constructor(
    code: ErrorCode = ERROR_CODES.ERRO_INTERNO,
    message = 'Erro interno',
    statusCode = 500,
    details?: unknown,
  ) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
  }
}
