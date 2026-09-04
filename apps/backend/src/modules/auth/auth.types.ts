import type {
  AuthResult,
  LoginBody,
  MfaRecoverBody,
  MfaRecoveryCodes,
  MfaSetup,
  MfaVerificarBody,
  RedefinirSenhaBody,
  RegistrarBody,
  Usuario,
} from '@quero-cuidar/shared';

export interface RegisterResult {
  usuarioId: string;
  mensagem: string;
}

export interface MessageResult {
  mensagem: string;
}

export type AuthResultWithRefresh = AuthResult & { refreshToken: string };

export interface AuthServiceContract {
  register(input: RegistrarBody): Promise<RegisterResult>;
  verifyEmail(tokenHash: string): Promise<MessageResult>;
  resendVerification(email: string): Promise<MessageResult>;
  login(input: LoginBody): Promise<AuthResultWithRefresh>;
  refresh(refreshToken: string): Promise<AuthResultWithRefresh>;
  logout(accessToken: string | undefined, refreshToken: string | undefined): Promise<void>;
  requestPasswordReset(email: string): Promise<MessageResult>;
  resetPassword(input: RedefinirSenhaBody): Promise<MessageResult>;
  authenticate(accessToken: string): Promise<Usuario>;
  startMfa(accessToken: string, refreshToken: string): Promise<MfaSetup>;
  verifyMfa(
    accessToken: string,
    refreshToken: string,
    input: MfaVerificarBody,
  ): Promise<AuthResultWithRefresh>;
  disableMfa(accessToken: string, refreshToken: string): Promise<MessageResult>;
  generateMfaRecoveryCodes(accessToken: string): Promise<MfaRecoveryCodes>;
  recoverMfa(
    accessToken: string,
    refreshToken: string,
    input: MfaRecoverBody,
  ): Promise<MessageResult>;
}
