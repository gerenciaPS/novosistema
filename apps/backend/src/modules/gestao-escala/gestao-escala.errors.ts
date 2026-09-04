import { ERROR_CODES } from '@quero-cuidar/shared';

import { AppError } from '../../shared/errors/app-error';

export function mapGestaoEscalaError(error: { code?: string; message?: string }) {
  const message = error.message ?? '';
  if (error.code === '23505' || message.includes('already been registered')) {
    return new AppError(ERROR_CODES.EMAIL_JA_CADASTRADO, 'Este email ja esta cadastrado.', 409);
  }
  if (message.includes('gestor_escala_nao_encontrado')) {
    return new AppError(
      ERROR_CODES.GESTOR_ESCALA_NAO_ENCONTRADO,
      'Nao existe um gestor ativo com este email.',
      404,
    );
  }
  if (error.code === '42501' || message.includes('vinculo_gestor_invalido')) {
    return new AppError(
      ERROR_CODES.VINCULO_GESTOR_INVALIDO,
      'O vinculo informado nao esta disponivel para esta conta.',
      403,
    );
  }
  return new AppError(
    ERROR_CODES.SERVICO_DADOS_INDISPONIVEL,
    'Nao foi possivel atualizar a gestao de escalas.',
    503,
  );
}
