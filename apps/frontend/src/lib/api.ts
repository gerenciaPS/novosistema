import type { AuthResult } from '@quero-cuidar/shared';
import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';

import { env } from './env';
import { useAuthStore } from '@/stores/auth-store';

export const api = axios.create({
  baseURL: env.VITE_API_URL,
  withCredentials: true,
});

interface RetryableRequest extends InternalAxiosRequestConfig {
  _retriedAfterRefresh?: boolean;
}

let refreshPromise: Promise<string> | null = null;

export class MfaRequiredError extends Error {
  constructor() {
    super('MFA necessario');
    this.name = 'MfaRequiredError';
  }
}

export async function refreshSession() {
  if (!refreshPromise) {
    refreshPromise = axios
      .post<{ data: AuthResult }>(`${env.VITE_API_URL}/auth/refresh`, undefined, {
        withCredentials: true,
      })
      .then(({ data }) => {
        if (data.data.mfaRequired) {
          useAuthStore
            .getState()
            .setMfaPending(data.data.accessToken, data.data.factorId);
          throw new MfaRequiredError();
        }
        useAuthStore.getState().setSession(data.data.accessToken, data.data.usuario);
        return data.data.accessToken;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }

  return refreshPromise;
}

function shouldRefreshSession(error: AxiosError, request?: RetryableRequest) {
  if (error.response?.status !== 401 || !request) return false;
  if (request._retriedAfterRefresh || request.url?.includes('/auth/')) return false;
  return Boolean(request.headers.Authorization);
}

api.interceptors.request.use((config) => {
  const accessToken = useAuthStore.getState().accessToken;
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const request = error.config as RetryableRequest | undefined;
    if (!shouldRefreshSession(error, request) || !request) throw error;

    request._retriedAfterRefresh = true;
    try {
      request.headers.Authorization = `Bearer ${await refreshSession()}`;
      return await api(request);
    } catch (refreshError) {
      useAuthStore.getState().clearSession();
      throw refreshError;
    }
  },
);
