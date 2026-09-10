export interface AuthCallbackFragment {
  hasSession: boolean;
  hasError: boolean;
  accessToken?: string;
  refreshToken?: string;
  type?: string;
}

export function parseAuthCallbackFragment(hash: string): AuthCallbackFragment {
  const normalizedHash = hash.startsWith('#') ? hash.slice(1) : hash;
  if (!normalizedHash) return { hasSession: false, hasError: false };

  const params = new URLSearchParams(normalizedHash);
  const accessToken = params.get('access_token') ?? undefined;
  const refreshToken = params.get('refresh_token') ?? undefined;
  return {
    hasSession: Boolean(accessToken && refreshToken),
    hasError: Boolean(params.get('error') || params.get('error_code')),
    accessToken,
    refreshToken,
    type: params.get('type') ?? undefined,
  };
}
