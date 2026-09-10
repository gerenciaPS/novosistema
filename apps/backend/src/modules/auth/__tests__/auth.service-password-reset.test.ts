import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AuthService } from '../auth.service';

const { auth } = vi.hoisted(() => ({
  auth: {
    verifyOtp: vi.fn(),
    setSession: vi.fn(),
    updateUser: vi.fn(),
    signOut: vi.fn(),
  },
}));

vi.mock('../../../config/supabase', () => ({
  createSupabaseAuthClient: () => ({ auth }),
  supabaseAuth: vi.fn(),
}));

function createService() {
  return new AuthService(
    {
      assertAllowed: vi.fn(),
      registerFailure: vi.fn(),
      registerSuccess: vi.fn(),
    },
    {
      establish: vi.fn(),
      assertAndTouch: vi.fn(),
      replace: vi.fn(),
      clear: vi.fn(),
    },
  );
}

describe('AuthService.resetPassword', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    auth.verifyOtp.mockResolvedValue({ error: null });
    auth.setSession.mockResolvedValue({ error: null });
    auth.updateUser.mockResolvedValue({ error: null });
    auth.signOut.mockResolvedValue({ error: null });
  });

  it('verifica token_hash antes de atualizar a senha', async () => {
    await createService().resetPassword({ tokenHash: 'a'.repeat(32), senha: 'Nova@Senha123' });

    expect(auth.verifyOtp).toHaveBeenCalledWith({ token_hash: 'a'.repeat(32), type: 'recovery' });
    expect(auth.setSession).not.toHaveBeenCalled();
    expect(auth.updateUser).toHaveBeenCalledWith({ password: 'Nova@Senha123' });
  });

  it('estabelece a sessao temporaria do callback padrao antes de atualizar', async () => {
    await createService().resetPassword({
      accessToken: 'access-token-temporario',
      refreshToken: 'refresh-token-temporario',
      senha: 'Nova@Senha123',
    });

    expect(auth.setSession).toHaveBeenCalledWith({
      access_token: 'access-token-temporario',
      refresh_token: 'refresh-token-temporario',
    });
    expect(auth.verifyOtp).not.toHaveBeenCalled();
    expect(auth.updateUser).toHaveBeenCalledWith({ password: 'Nova@Senha123' });
  });
});
