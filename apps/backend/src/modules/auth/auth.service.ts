import {
  ERROR_CODES,
  TipoUsuarioSchema,
  type LoginBody,
  type MfaRecoverBody,
  type MfaRecoveryCodes,
  type MfaSetup,
  type MfaVerificarBody,
  type RedefinirSenhaBody,
  type RegistrarBody,
  type Usuario,
} from '@quero-cuidar/shared';

import { createSupabaseAuthClient, supabaseAuth } from '../../config/supabase';
import { env } from '../../config/env';
import { AppError } from '../../shared/errors/app-error';
import { createAuthAttemptStore, type AuthAttemptStoreContract } from './auth-attempt-store';
import { mapAuthError } from './auth-error';
import { AuthMfaService } from './auth-mfa.service';
import {
  createSessionActivityStore,
  type SessionActivityStoreContract,
} from './session-activity-store';
import type {
  AuthResultWithRefresh,
  AuthServiceContract,
  MessageResult,
  RegisterResult,
} from './auth.types';

interface UsuarioRow {
  id: string;
  email: string;
  tipo: string;
  perfil_completo: boolean;
  email_verificado: boolean;
  mfa_ativo: boolean;
}

type SupabaseAuthClient = ReturnType<typeof createSupabaseAuthClient>;

async function establishPasswordRecoverySession(
  client: SupabaseAuthClient,
  input: RedefinirSenhaBody,
) {
  if ('tokenHash' in input) {
    const { error } = await client.auth.verifyOtp({
      token_hash: input.tokenHash,
      type: 'recovery',
    });
    if (error) throw mapAuthError(error);
    return;
  }

  const { error } = await client.auth.setSession({
    access_token: input.accessToken,
    refresh_token: input.refreshToken,
  });
  if (error) throw mapAuthError(error);
}

async function loadUsuario(accessToken: string): Promise<Usuario> {
  const { data, error } = await supabaseAuth(accessToken)
    .from('usuarios')
    .select('id,email,tipo,perfil_completo,email_verificado,mfa_ativo')
    .single<UsuarioRow>();

  if (error || !data) {
    throw new AppError(ERROR_CODES.NAO_AUTENTICADO, 'O perfil da conta nao foi encontrado.', 401);
  }

  return {
    id: data.id,
    email: data.email,
    tipo: TipoUsuarioSchema.parse(data.tipo),
    perfilCompleto: data.perfil_completo,
    emailVerificado: data.email_verificado,
    mfaAtivo: data.mfa_ativo,
  };
}

export class AuthService implements AuthServiceContract {
  private readonly mfaService = new AuthMfaService(loadUsuario);

  constructor(
    private readonly attemptStore: AuthAttemptStoreContract = createAuthAttemptStore(),
    private readonly sessionActivity: SessionActivityStoreContract = createSessionActivityStore(),
  ) {}

  async register(input: RegistrarBody): Promise<RegisterResult> {
    const client = createSupabaseAuthClient();
    const { data, error } = await client.auth.signUp({
      email: input.email,
      password: input.senha,
      options: {
        data: { tipo: input.tipo, aceite_termos: input.aceiteTermos },
        emailRedirectTo: `${env.FRONTEND_URL}/verificar-email`,
      },
    });

    if (error) throw mapAuthError(error);
    if (!data.user || data.user.identities?.length === 0) {
      throw new AppError(ERROR_CODES.EMAIL_JA_CADASTRADO, 'Este email ja esta cadastrado.', 409);
    }

    return {
      usuarioId: data.user.id,
      mensagem: 'Conta criada. Verifique seu email para ativa-la.',
    };
  }

  async verifyEmail(tokenHash: string): Promise<MessageResult> {
    const { error } = await createSupabaseAuthClient().auth.verifyOtp({
      token_hash: tokenHash,
      type: 'email',
    });
    if (error) throw mapAuthError(error);
    return { mensagem: 'Email confirmado. Sua conta esta pronta para entrar.' };
  }

  async resendVerification(email: string): Promise<MessageResult> {
    const { error } = await createSupabaseAuthClient().auth.resend({
      type: 'signup',
      email,
      options: { emailRedirectTo: `${env.FRONTEND_URL}/verificar-email` },
    });
    if (error) throw mapAuthError(error);
    return { mensagem: 'Se a conta estiver pendente, um novo email sera enviado.' };
  }

  async login(input: LoginBody): Promise<AuthResultWithRefresh> {
    await this.attemptStore.assertAllowed(input.email);
    const client = createSupabaseAuthClient();
    const { data, error } = await client.auth.signInWithPassword({
      email: input.email,
      password: input.senha,
    });

    if (error || !data.session) {
      await this.attemptStore.registerFailure(input.email);
      if (error) throw mapAuthError(error);
      throw new AppError(ERROR_CODES.CREDENCIAIS_INVALIDAS, 'Email ou senha incorretos.', 401);
    }

    await this.attemptStore.registerSuccess(input.email);
    const result = await this.mfaService.buildAuthResult(data.session);
    try {
      await this.sessionActivity.establish(result.accessToken);
    } catch (activityError) {
      await client.auth.signOut({ scope: 'global' });
      throw activityError;
    }
    return result;
  }

  async refresh(refreshToken: string): Promise<AuthResultWithRefresh> {
    const client = createSupabaseAuthClient();
    const { data, error } = await client.auth.refreshSession({
      refresh_token: refreshToken,
    });
    if (error || !data.session) {
      throw new AppError(ERROR_CODES.SESSAO_EXPIRADA, 'Sua sessao expirou. Entre novamente.', 401);
    }
    try {
      await this.sessionActivity.assertAndTouch(data.session.access_token);
    } catch (activityError) {
      await client.auth.signOut({ scope: 'global' });
      throw activityError;
    }
    return this.mfaService.buildAuthResult(data.session);
  }

  async logout(accessToken: string | undefined, refreshToken: string | undefined): Promise<void> {
    if (!accessToken || !refreshToken) {
      if (accessToken) await this.sessionActivity.clear(accessToken).catch(() => undefined);
      return;
    }
    const client = createSupabaseAuthClient();
    const { error: sessionError } = await client.auth.setSession({
      access_token: accessToken,
      refresh_token: refreshToken,
    });
    if (!sessionError) await client.auth.signOut({ scope: 'global' });
    await this.sessionActivity.clear(accessToken).catch(() => undefined);
  }

  async requestPasswordReset(email: string): Promise<MessageResult> {
    const { error } = await createSupabaseAuthClient().auth.resetPasswordForEmail(email, {
      redirectTo: `${env.FRONTEND_URL}/redefinir-senha`,
    });
    if (error && error.status === 429) throw mapAuthError(error);
    return { mensagem: 'Se o email estiver cadastrado, voce recebera as instrucoes.' };
  }

  async resetPassword(input: RedefinirSenhaBody): Promise<MessageResult> {
    const client = createSupabaseAuthClient();
    await establishPasswordRecoverySession(client, input);

    const { error: updateError } = await client.auth.updateUser({ password: input.senha });
    if (updateError) throw mapAuthError(updateError);
    await client.auth.signOut({ scope: 'global' });
    return { mensagem: 'Senha redefinida. Entre novamente com sua nova senha.' };
  }

  async authenticate(accessToken: string): Promise<Usuario> {
    const { data, error } = await createSupabaseAuthClient().auth.getUser(accessToken);
    if (error || !data.user) {
      throw new AppError(ERROR_CODES.NAO_AUTENTICADO, 'Sessao invalida ou expirada.', 401);
    }
    await this.sessionActivity.assertAndTouch(accessToken);
    const usuario = await loadUsuario(accessToken);
    return this.mfaService.requireStrongSession(data.user, accessToken, usuario);
  }

  async startMfa(accessToken: string, refreshToken: string): Promise<MfaSetup> {
    return this.mfaService.start(accessToken, refreshToken);
  }

  async verifyMfa(
    accessToken: string,
    refreshToken: string,
    input: MfaVerificarBody,
  ): Promise<AuthResultWithRefresh> {
    await this.sessionActivity.assertAndTouch(accessToken);
    const result = await this.mfaService.verify(accessToken, refreshToken, input);
    await this.sessionActivity.replace(accessToken, result.accessToken);
    return result;
  }

  async disableMfa(accessToken: string, refreshToken: string): Promise<MessageResult> {
    const result = await this.mfaService.disable(accessToken, refreshToken);
    await this.sessionActivity.clear(accessToken).catch(() => undefined);
    return result;
  }

  async generateMfaRecoveryCodes(accessToken: string): Promise<MfaRecoveryCodes> {
    return this.mfaService.generateRecoveryCodes(accessToken);
  }

  async recoverMfa(
    accessToken: string,
    refreshToken: string,
    input: MfaRecoverBody,
  ): Promise<MessageResult> {
    await this.sessionActivity.assertAndTouch(accessToken);
    const result = await this.mfaService.recover(accessToken, refreshToken, input);
    await this.sessionActivity.clear(accessToken).catch(() => undefined);
    return result;
  }
}
