import { ERROR_CODES } from '@quero-cuidar/shared';

import { supabaseAdmin } from '../../config/supabase';
import { AppError } from '../../shared/errors/app-error';
import { mapAuthError } from './auth-error';

export interface AuthMfaRecoveryCommandContract {
  removerFatores: (userId: string) => Promise<void>;
}

export class AuthMfaRecoveryCommandService implements AuthMfaRecoveryCommandContract {
  async removerFatores(userId: string) {
    const { data, error } = await supabaseAdmin.auth.admin.mfa.listFactors({ userId });
    if (error || !data) {
      if (error) throw mapAuthError(error);
      throw new AppError(ERROR_CODES.ERRO_INTERNO, 'Nao foi possivel recuperar o MFA.', 500);
    }

    for (const factor of data.factors) {
      const { error: deleteError } = await supabaseAdmin.auth.admin.mfa.deleteFactor({
        userId,
        id: factor.id,
      });
      if (deleteError) throw mapAuthError(deleteError);
    }

    const { error: finalizeError } = await supabaseAdmin.rpc('finalizar_recuperacao_mfa', {
      p_usuario_id: userId,
    });
    if (finalizeError) {
      throw new AppError(
        ERROR_CODES.SERVICO_AUTENTICACAO_INDISPONIVEL,
        'Nao foi possivel concluir a recuperacao do MFA.',
        503,
      );
    }
  }
}
