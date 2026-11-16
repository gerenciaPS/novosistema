import { ERROR_CODES } from '@quero-cuidar/shared';

import { AppError } from '../../shared/errors/app-error';

// O mapeamento centraliza codigos legados do Postgres e os novos erros operacionais.
// eslint-disable-next-line complexity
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
  const operationalError = [
    {
      marker: 'risco_mei_confirmacao_obrigatoria',
      code: ERROR_CODES.LIMITE_EXCEDIDO,
      userMessage:
        'Este profissional ja possui dois plantoes confirmados para o mesmo pagador nesta semana. Confirme a ciencia do risco para continuar.',
      status: 409,
    },
    {
      marker: 'limite_mei_total_semanal',
      code: ERROR_CODES.LIMITE_EXCEDIDO,
      userMessage: 'O profissional ja atingiu quatro plantoes confirmados nesta semana.',
      status: 409,
    },
    {
      marker: 'conflito_agenda_profissional',
      code: ERROR_CODES.PROFISSIONAL_CONFLITO_AGENDA,
      userMessage: 'O profissional ja possui um plantao nesse horario.',
      status: 409,
    },
    {
      marker: 'motivo_alteracao_obrigatorio',
      code: ERROR_CODES.VALIDACAO_FALHOU,
      userMessage: 'Informe o motivo da alteracao porque esta escala ja foi publicada.',
      status: 400,
    },
    {
      marker: 'pagador_invalido',
      code: ERROR_CODES.VALIDACAO_FALHOU,
      userMessage: 'Selecione apenas a familia responsavel por esta casa ou a empresa.',
      status: 400,
    },
    {
      marker: 'pagador_familia_incompativel',
      code: ERROR_CODES.VALIDACAO_FALHOU,
      userMessage: 'Este pagador nao pertence a familia responsavel por esta casa.',
      status: 400,
    },
    {
      marker: 'plantao_horario_ja_ocupado',
      code: ERROR_CODES.PROFISSIONAL_CONFLITO_AGENDA,
      userMessage: 'Ja existe cobertura para a pessoa assistida neste horario.',
      status: 409,
    },
    {
      marker: 'plantao_nao_editavel',
      code: ERROR_CODES.VALIDACAO_FALHOU,
      userMessage: 'Plantoes em andamento ou finalizados nao podem ter o horario alterado.',
      status: 409,
    },
    {
      marker: 'plantao_nao_cancelavel',
      code: ERROR_CODES.VALIDACAO_FALHOU,
      userMessage: 'Este plantao nao pode mais ser cancelado por esta tela.',
      status: 409,
    },
  ].find((item) => message.includes(item.marker));
  if (operationalError) {
    return new AppError(
      operationalError.code,
      operationalError.userMessage,
      operationalError.status,
    );
  }
  if (error.code === 'P0001' || message.includes('invalida') || message.includes('invalido')) {
    return new AppError(ERROR_CODES.VALIDACAO_FALHOU, 'Revise os dados informados.', 400);
  }
  if (error.code === 'P0002' || message.includes('nao_encontrada')) {
    return new AppError(ERROR_CODES.NAO_ENCONTRADO, 'Registro nao encontrado.', 404);
  }
  return new AppError(
    ERROR_CODES.SERVICO_DADOS_INDISPONIVEL,
    'Nao foi possivel atualizar a gestao de escalas.',
    503,
  );
}
