import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useAuthStore } from '@/stores/auth-store';
import { LoginPage } from './LoginPage';

vi.mock('@/lib/auth-api', () => ({
  login: vi.fn(),
  getApiErrorMessage: vi.fn((_error, fallback) => fallback),
}));

describe('LoginPage', () => {
  beforeEach(() => {
    useAuthStore.getState().clearSession();
  });

  it('valida os campos antes de enviar', async () => {
    const user = userEvent.setup();
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <LoginPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Informe um email valido');
  });
});
