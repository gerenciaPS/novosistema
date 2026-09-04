import { ERROR_CODES } from '@quero-cuidar/shared';
import type { AuthError } from '@supabase/supabase-js';

import { AppError } from '../../shared/errors/app-error';

function mapSpecialAuthError(error: AuthError) {
  if (error.name === 'AuthRetryableFetchError' || error.status === 0) {
    return new AppError(
      ERROR_CODES.SERVICO_AUTENTICACAO_INDISPONIVEL,
      'O servico de autenticacao esta temporariamente indisponivel. Tente novamente em instantes.',
      503,
    );
  }

  const code = error.code ?? '';
  if (['mfa_challenge_expired', 'mfa_factor_not_found', 'mfa_verification_failed'].includes(code)) {
    return new AppError(
      ERROR_CODES.MFA_CODIGO_INVALIDO,
      'O codigo do autenticador e invalido ou expirou.',
      400,
    );
  }

  if (code === 'insufficient_aal') {
    return new AppError(
      ERROR_CODES.MFA_NECESSARIO,
      'Confirme o codigo do autenticador para continuar.',
      403,
    );
  }

  return undefined;
}

export function mapAuthError(error: AuthError): AppError {
  if (error.code === 'email_not_confirmed') {
    return new AppError(
      ERROR_CODES.EMAIL_NAO_VERIFICADO,
      'Confirme seu email antes de entrar.',
      403,
    );
  }

  if (error.code === 'invalid_credentials') {
    return new AppError(ERROR_CODES.CREDENCIAIS_INVALIDAS, 'Email ou senha incorretos.', 401);
  }

  if (['email_exists', 'user_already_exists'].includes(error.code ?? '')) {
    return new AppError(ERROR_CODES.EMAIL_JA_CADASTRADO, 'Este email ja esta cadastrado.', 409);
  }

  if (['otp_expired', 'otp_disabled'].includes(error.code ?? '')) {
    return new AppError(ERROR_CODES.TOKEN_INVALIDO, 'Este link e invalido ou expirou.', 400);
  }

  const specialError = mapSpecialAuthError(error);
  if (specialError) return specialError;

  if (error.status === 429) {
    return new AppError(
      ERROR_CODES.LIMITE_EXCEDIDO,
      'Limite de tentativas excedido. Tente novamente mais tarde.',
      429,
    );
  }

  return new AppError(
    ERROR_CODES.SERVICO_AUTENTICACAO_INDISPONIVEL,
    'Nao foi possivel concluir a autenticacao.',
    error.status && error.status < 500 ? error.status : 503,
  );
}
