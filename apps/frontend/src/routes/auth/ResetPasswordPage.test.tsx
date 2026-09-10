import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ResetPasswordPage } from './ResetPasswordPage';

const { resetPassword } = vi.hoisted(() => ({ resetPassword: vi.fn() }));

vi.mock('@/lib/auth-api', () => ({
  resetPassword,
  getApiErrorMessage: vi.fn((_error, fallback) => fallback),
}));

function renderPage(initialEntry: string) {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <ResetPasswordPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('ResetPasswordPage', () => {
  beforeEach(() => resetPassword.mockReset());

  it('envia token_hash e nova senha ao backend', async () => {
    const user = userEvent.setup();
    const tokenHash = 'b'.repeat(32);
    resetPassword.mockResolvedValueOnce({ mensagem: 'Senha redefinida.' });
    renderPage(`/redefinir-senha?token_hash=${tokenHash}&type=recovery`);

    await user.type(screen.getByLabelText('Nova senha'), 'Nova@Senha123');
    await user.type(screen.getByLabelText('Confirmar nova senha'), 'Nova@Senha123');
    await user.click(screen.getByRole('button', { name: 'Atualizar senha' }));

    await waitFor(() => expect(resetPassword).toHaveBeenCalled());
    expect(resetPassword.mock.calls[0]?.[0]).toEqual({ tokenHash, senha: 'Nova@Senha123' });
  });

  it('usa a sessao temporaria do callback padrao sem manter tokens na URL', async () => {
    const user = userEvent.setup();
    const accessToken = 'access-token-temporario';
    const refreshToken = 'refresh-token-temporario';
    resetPassword.mockResolvedValueOnce({ mensagem: 'Senha redefinida.' });
    renderPage(
      `/redefinir-senha#access_token=${accessToken}&refresh_token=${refreshToken}&type=recovery`,
    );

    await user.type(screen.getByLabelText('Nova senha'), 'Nova@Senha123');
    await user.type(screen.getByLabelText('Confirmar nova senha'), 'Nova@Senha123');
    await user.click(screen.getByRole('button', { name: 'Atualizar senha' }));

    await waitFor(() => expect(resetPassword).toHaveBeenCalled());
    expect(resetPassword.mock.calls[0]?.[0]).toEqual({
      accessToken,
      refreshToken,
      senha: 'Nova@Senha123',
    });
  });
});
