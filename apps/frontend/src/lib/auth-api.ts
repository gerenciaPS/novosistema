import type {
  AuthResult,
  LoginBody,
  MfaRecoverBody,
  MfaRecoveryCodes,
  MfaSetup,
  MfaVerificarBody,
  RedefinirSenhaBody,
  RegistrarBody,
} from '@quero-cuidar/shared';
import axios from 'axios';

import { api } from './api';
import { useAuthStore } from '@/stores/auth-store';

interface MessageResponse {
  data: { mensagem: string };
}

export function getApiErrorMessage(error: unknown, fallback: string) {
  if (!axios.isAxiosError(error)) return fallback;
  const message = (error.response?.data as { error?: { message?: string } } | undefined)?.error
    ?.message;
  return message ?? fallback;
}

export function getApiErrorCode(error: unknown) {
  if (!axios.isAxiosError(error)) return undefined;
  return (error.response?.data as { error?: { code?: string } } | undefined)?.error?.code;
}

export async function register(input: RegistrarBody) {
  const { data } = await api.post<{ data: { usuarioId: string; mensagem: string } }>(
    '/auth/registrar',
    input,
  );
  return data.data;
}

export async function login(input: LoginBody) {
  const { data } = await api.post<{ data: AuthResult }>('/auth/login', input);
  if (data.data.mfaRequired) {
    useAuthStore.getState().setMfaPending(data.data.accessToken, data.data.factorId);
  } else {
    useAuthStore.getState().setSession(data.data.accessToken, data.data.usuario);
  }
  return data.data;
}

export async function logout() {
  const pendingToken = useAuthStore.getState().mfaPending?.accessToken;
  try {
    await api.post('/auth/logout', undefined, {
      headers: pendingToken ? { Authorization: `Bearer ${pendingToken}` } : undefined,
    });
  } finally {
    useAuthStore.getState().clearSession();
  }
}

export async function verifyEmail(tokenHash: string) {
  const { data } = await api.get<MessageResponse>('/auth/verificar-email', {
    params: { token_hash: tokenHash, type: 'email' },
  });
  return data.data;
}

export async function resendVerification(email: string) {
  const { data } = await api.post<MessageResponse>('/auth/reenviar-verificacao', { email });
  return data.data;
}

export async function requestPasswordReset(email: string) {
  const { data } = await api.post<MessageResponse>('/auth/esqueci-senha', { email });
  return data.data;
}

export async function resetPassword(input: RedefinirSenhaBody) {
  const { data } = await api.post<MessageResponse>('/auth/redefinir-senha', input);
  return data.data;
}

export async function startMfa() {
  const { data } = await api.post<{ data: MfaSetup }>('/auth/mfa/iniciar');
  return data.data;
}

export async function verifyMfa(input: MfaVerificarBody) {
  const pending = useAuthStore.getState().mfaPending;
  const accessToken = pending?.accessToken ?? useAuthStore.getState().accessToken;
  if (!accessToken) throw new Error('Sessao MFA ausente');

  const { data } = await api.post<{ data: AuthResult }>('/auth/mfa/verificar', input, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (data.data.mfaRequired) throw new Error('O MFA nao foi concluido');
  useAuthStore.getState().setSession(data.data.accessToken, data.data.usuario);
  return data.data;
}

export async function disableMfa() {
  const { data } = await api.delete<MessageResponse>('/auth/mfa');
  useAuthStore.getState().clearSession();
  return data.data;
}

export async function generateMfaRecoveryCodes() {
  const { data } = await api.post<{ data: MfaRecoveryCodes }>('/auth/mfa/codigos-recuperacao');
  return data.data;
}

export async function recoverMfa(input: MfaRecoverBody) {
  const pending = useAuthStore.getState().mfaPending;
  if (!pending) throw new Error('Sessao MFA ausente');

  const { data } = await api.post<MessageResponse>('/auth/mfa/recuperar', input, {
    headers: { Authorization: `Bearer ${pending.accessToken}` },
  });
  useAuthStore.getState().clearSession();
  return data.data;
}
