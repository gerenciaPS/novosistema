import {
  ERROR_CODES,
  type MfaRecoverBody,
  type MfaRecoveryCodes,
  type MfaSetup,
  type MfaVerificarBody,
  type Usuario,
} from '@quero-cuidar/shared';
import type { Session, User } from '@supabase/supabase-js';

import { createSupabaseAuthClient, supabaseAuth } from '../../config/supabase';
import { AppError } from '../../shared/errors/app-error';
import { mapAuthError } from './auth-error';
import {
  AuthMfaRecoveryCommandService,
  type AuthMfaRecoveryCommandContract,
} from './auth-mfa-recovery-command.service';
import {
  generateRecoveryCodes as createRecoveryCodes,
  hashRecoveryCode,
} from './auth-recovery-codes';
import type { AuthResultWithRefresh, MessageResult } from './auth.types';

type UsuarioLoader = (accessToken: string) => Promise<Usuario>;

function verifiedTotpFactor(user: User) {
  return user.factors?.find(
    (factor) => factor.factor_type === 'totp' && factor.status === 'verified',
  );
}

async function setMfaStatus(accessToken: string, mfaAtivo: boolean) {
  const { error } = await supabaseAuth(accessToken).rpc('definir_meu_status_mfa', {
    p_ativo: mfaAtivo,
  });

  if (error) {
    throw new AppError(
      ERROR_CODES.SERVICO_AUTENTICACAO_INDISPONIVEL,
      'Nao foi possivel sincronizar a seguranca da conta.',
      503,
    );
  }
}

async function getAssuranceLevel(accessToken: string) {
  const { data, error } =
    await createSupabaseAuthClient().auth.mfa.getAuthenticatorAssuranceLevel(accessToken);
  if (error || !data) {
    if (error) throw mapAuthError(error);
    throw new AppError(ERROR_CODES.SESSAO_EXPIRADA, 'Sua sessao expirou. Entre novamente.', 401);
  }
  return data.currentLevel;
}

async function createSessionClient(accessToken: string, refreshToken: string) {
  const client = createSupabaseAuthClient();
  const { data, error } = await client.auth.setSession({
    access_token: accessToken,
    refresh_token: refreshToken,
  });
  if (error || !data.session) {
    if (error) throw mapAuthError(error);
    throw new AppError(ERROR_CODES.SESSAO_EXPIRADA, 'Sua sessao expirou. Entre novamente.', 401);
  }
  return client;
}

export class AuthMfaService {
  constructor(
    private readonly loadUsuario: UsuarioLoader,
    private readonly recoveryCommands: AuthMfaRecoveryCommandContract = new AuthMfaRecoveryCommandService(),
  ) {}

  async buildSession(session: Session): Promise<AuthResultWithRefresh> {
    return {
      mfaRequired: false,
      accessToken: session.access_token,
      refreshToken: session.refresh_token,
      expiresIn: session.expires_in,
      usuario: await this.loadUsuario(session.access_token),
    };
  }

  async buildAuthResult(session: Session): Promise<AuthResultWithRefresh> {
    const factor = verifiedTotpFactor(session.user);
    await setMfaStatus(session.access_token, Boolean(factor));

    if (factor && (await getAssuranceLevel(session.access_token)) !== 'aal2') {
      return {
        mfaRequired: true,
        accessToken: session.access_token,
        refreshToken: session.refresh_token,
        expiresIn: session.expires_in,
        factorId: factor.id,
      };
    }

    return this.buildSession(session);
  }

  async requireStrongSession(user: User, accessToken: string, usuario: Usuario) {
    const factor = verifiedTotpFactor(user);
    if (usuario.mfaAtivo !== Boolean(factor)) {
      await setMfaStatus(accessToken, Boolean(factor));
      usuario.mfaAtivo = Boolean(factor);
    }

    if (factor && (await getAssuranceLevel(accessToken)) !== 'aal2') {
      throw new AppError(
        ERROR_CODES.MFA_NECESSARIO,
        'Confirme o codigo do autenticador para continuar.',
        403,
      );
    }
    return usuario;
  }

  async start(accessToken: string, refreshToken: string): Promise<MfaSetup> {
    const client = await createSessionClient(accessToken, refreshToken);
    const { data: factors, error: listError } = await client.auth.mfa.listFactors();
    if (listError || !factors) {
      if (listError) throw mapAuthError(listError);
      throw new AppError(ERROR_CODES.ERRO_INTERNO, 'Nao foi possivel consultar o MFA.', 500);
    }

    if (factors.totp.length > 0) {
      throw new AppError(ERROR_CODES.ACESSO_NEGADO, 'O MFA ja esta ativo nesta conta.', 409);
    }

    for (const factor of factors.all.filter((item) => item.status === 'unverified')) {
      const { error } = await client.auth.mfa.unenroll({ factorId: factor.id });
      if (error) throw mapAuthError(error);
    }

    const { data, error } = await client.auth.mfa.enroll({
      factorType: 'totp',
      friendlyName: 'Quero Cuidar',
      issuer: 'Quero Cuidar',
    });
    if (error || !data) {
      if (error) throw mapAuthError(error);
      throw new AppError(ERROR_CODES.ERRO_INTERNO, 'Nao foi possivel iniciar o MFA.', 500);
    }

    return {
      factorId: data.id,
      qrCode: data.totp.qr_code,
      segredo: data.totp.secret,
      uri: data.totp.uri,
    };
  }

  async verify(
    accessToken: string,
    refreshToken: string,
    input: MfaVerificarBody,
  ): Promise<AuthResultWithRefresh> {
    const client = await createSessionClient(accessToken, refreshToken);
    const { data, error } = await client.auth.mfa.challengeAndVerify({
      factorId: input.factorId,
      code: input.codigo,
    });
    if (error || !data) {
      if (error) throw mapAuthError(error);
      throw new AppError(ERROR_CODES.MFA_CODIGO_INVALIDO, 'Codigo do autenticador invalido.', 400);
    }

    await setMfaStatus(data.access_token, true);
    return this.buildSession({
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      expires_in: data.expires_in,
      token_type: data.token_type,
      user: data.user,
    });
  }

  async disable(accessToken: string, refreshToken: string): Promise<MessageResult> {
    if ((await getAssuranceLevel(accessToken)) !== 'aal2') {
      throw new AppError(
        ERROR_CODES.MFA_NECESSARIO,
        'Confirme o codigo do autenticador antes de desativar o MFA.',
        403,
      );
    }

    const client = await createSessionClient(accessToken, refreshToken);
    const { data: userData, error: userError } = await client.auth.getUser();
    if (userError || !userData.user) {
      if (userError) throw mapAuthError(userError);
      throw new AppError(ERROR_CODES.SESSAO_EXPIRADA, 'Sua sessao expirou. Entre novamente.', 401);
    }

    const { data: factors, error: listError } = await client.auth.mfa.listFactors();
    if (listError || !factors) {
      if (listError) throw mapAuthError(listError);
      throw new AppError(ERROR_CODES.ERRO_INTERNO, 'Nao foi possivel consultar o MFA.', 500);
    }

    for (const factor of factors.totp) {
      const { error } = await client.auth.mfa.unenroll({ factorId: factor.id });
      if (error) throw mapAuthError(error);
    }

    await setMfaStatus(accessToken, false);
    await client.auth.signOut({ scope: 'global' });
    return { mensagem: 'MFA desativado. Entre novamente para continuar.' };
  }

  async generateRecoveryCodes(accessToken: string): Promise<MfaRecoveryCodes> {
    if ((await getAssuranceLevel(accessToken)) !== 'aal2') {
      throw new AppError(
        ERROR_CODES.MFA_NECESSARIO,
        'Confirme o codigo do autenticador antes de gerar codigos de recuperacao.',
        403,
      );
    }

    const { data, error } = await createSupabaseAuthClient().auth.getUser(accessToken);
    if (error || !data.user || !verifiedTotpFactor(data.user)) {
      throw new AppError(ERROR_CODES.MFA_NECESSARIO, 'Ative o MFA antes de gerar os codigos.', 403);
    }

    const codes = createRecoveryCodes();
    const { error: replaceError } = await supabaseAuth(accessToken).rpc(
      'substituir_meus_codigos_mfa',
      { p_hashes: codes.map(hashRecoveryCode) },
    );
    if (replaceError) {
      throw new AppError(
        ERROR_CODES.SERVICO_AUTENTICACAO_INDISPONIVEL,
        'Nao foi possivel gerar os codigos de recuperacao.',
        503,
      );
    }

    return { codigos: codes };
  }

  async recover(
    accessToken: string,
    refreshToken: string,
    input: MfaRecoverBody,
  ): Promise<MessageResult> {
    const client = await createSessionClient(accessToken, refreshToken);
    const { data: userData, error: userError } = await client.auth.getUser();
    if (userError || !userData.user || !verifiedTotpFactor(userData.user)) {
      throw new AppError(ERROR_CODES.SESSAO_EXPIRADA, 'Sua sessao expirou. Entre novamente.', 401);
    }

    const { data: consumedCode, error: consumeError } = await supabaseAuth(accessToken).rpc(
      'consumir_meu_codigo_recuperacao_mfa',
      { p_hash: hashRecoveryCode(input.codigoRecuperacao) },
    );

    if (consumeError) {
      throw new AppError(
        ERROR_CODES.SERVICO_AUTENTICACAO_INDISPONIVEL,
        'Nao foi possivel validar o codigo de recuperacao.',
        503,
      );
    }
    if (!consumedCode) {
      throw new AppError(
        ERROR_CODES.MFA_CODIGO_RECUPERACAO_INVALIDO,
        'O codigo de recuperacao e invalido ou ja foi usado.',
        400,
      );
    }

    await this.recoveryCommands.removerFatores(userData.user.id);
    await client.auth.signOut({ scope: 'global' });
    return { mensagem: 'MFA removido. Entre novamente e configure um novo autenticador.' };
  }
}
