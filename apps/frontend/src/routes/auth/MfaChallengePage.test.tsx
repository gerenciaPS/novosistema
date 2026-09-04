import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useAuthStore } from '@/stores/auth-store';
import { MfaChallengePage } from './MfaChallengePage';

const { recoverMfa, verifyMfa } = vi.hoisted(() => ({
  recoverMfa: vi.fn(),
  verifyMfa: vi.fn(),
}));

vi.mock('@/lib/auth-api', () => ({
  recoverMfa,
  verifyMfa,
  logout: vi.fn(),
  getApiErrorMessage: vi.fn((_error, fallback) => fallback),
}));

describe('MfaChallengePage', () => {
  beforeEach(() => {
    recoverMfa.mockReset();
    verifyMfa.mockReset();
    useAuthStore
      .getState()
      .setMfaPending('access-token-aal1', 'c9ca50a8-e723-4851-92d8-35bca66b76f7');
  });

  it('recusa codigo incompleto antes de chamar a API', async () => {
    const user = userEvent.setup();
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <MfaChallengePage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await user.type(screen.getByLabelText('Codigo de 6 digitos'), '123');
    fireEvent.submit(screen.getByRole('button', { name: 'Confirmar codigo' }).closest('form')!);

    expect(await screen.findByRole('alert')).toHaveTextContent('Informe o codigo de 6 digitos');
    expect(verifyMfa).not.toHaveBeenCalled();
  });

  it('valida o formato do codigo de recuperacao antes de chamar a API', async () => {
    const user = userEvent.setup();
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <MfaChallengePage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'Recuperacao' }));
    await user.type(screen.getByLabelText('Codigo de recuperacao'), 'ABCD');
    fireEvent.submit(screen.getByRole('button', { name: 'Recuperar acesso' }).closest('form')!);

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(recoverMfa).not.toHaveBeenCalled();
  });
});
