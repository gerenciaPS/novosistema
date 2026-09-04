import type { Paciente } from '@quero-cuidar/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { listarPacientes } from '@/modules/pacientes/paciente-api';
import { useAuthStore } from '@/stores/auth-store';
import { BuscarProfissionaisPage } from './BuscarProfissionaisPage';
import { buscarProfissionais } from './profissionais-api';

vi.mock('@/modules/pacientes/paciente-api', () => ({ listarPacientes: vi.fn() }));
vi.mock('./profissionais-api', () => ({
  buscarProfissionais: vi.fn(),
  favoritarProfissional: vi.fn(),
  desfavoritarProfissional: vi.fn(),
}));

const paciente = {
  id: 'd4858cf2-9620-43dd-b7d8-e5b572d353f0',
  nomeCompleto: 'Maria de Souza',
} as Paciente;

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <BuscarProfissionaisPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('BuscarProfissionaisPage', () => {
  beforeEach(() => {
    useAuthStore.getState().setSession('access-token', {
      id: 'd7d7308f-29b6-4c7a-8f76-60f63f17dc71',
      email: 'familia@example.com',
      tipo: 'familia',
      perfilCompleto: true,
      emailVerificado: true,
      mfaAtivo: false,
    });
    vi.mocked(listarPacientes).mockResolvedValue([paciente]);
    vi.mocked(buscarProfissionais).mockResolvedValue({
      data: [],
      paginacao: { pagina: 1, tamanhoPagina: 20, total: 0, totalPaginas: 0 },
    });
  });

  it('orienta criar demanda aberta quando a busca nao encontra profissionais', async () => {
    renderPage();

    expect(await screen.findByText('Nenhum profissional encontrado')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Criar demanda aberta' })).toHaveAttribute(
      'href',
      '/plantoes/novo',
    );
  });
});
