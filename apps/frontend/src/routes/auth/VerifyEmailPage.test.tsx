import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { VerifyEmailPage } from './VerifyEmailPage';

const { verifyEmail } = vi.hoisted(() => ({ verifyEmail: vi.fn() }));

vi.mock('@/lib/auth-api', () => ({
  verifyEmail,
  resendVerification: vi.fn(),
  getApiErrorMessage: vi.fn((_error, fallback) => fallback),
}));

function renderPage(initialEntry: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <VerifyEmailPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('VerifyEmailPage', () => {
  beforeEach(() => verifyEmail.mockReset());

  it('confirma o token_hash pelo backend', async () => {
    verifyEmail.mockResolvedValueOnce({ mensagem: 'Email confirmado.' });
    renderPage(`/verificar-email?token_hash=${'a'.repeat(32)}&type=email`);

    await waitFor(() => expect(verifyEmail).toHaveBeenCalledWith('a'.repeat(32)));
    expect(await screen.findByRole('heading', { name: 'Email confirmado' })).toBeInTheDocument();
  });

  it('aceita callback legado ja confirmado sem reutilizar os tokens', async () => {
    renderPage('/verificar-email#access_token=secret&refresh_token=refresh&type=signup');

    expect(screen.getByRole('heading', { name: 'Email confirmado' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Entrar na conta' })).toBeInTheDocument();
    expect(verifyEmail).not.toHaveBeenCalled();
  });
});
