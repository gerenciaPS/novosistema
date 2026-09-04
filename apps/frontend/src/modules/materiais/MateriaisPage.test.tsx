import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useAuthStore } from '@/stores/auth-store';
import { MateriaisPage } from './MateriaisPage';
import { criarMaterial } from './materiais-api';

vi.mock('./materiais-api', () => ({
  atualizarMaterial: vi.fn(),
  buscarRelatorioMateriais: vi.fn(async () => ({
    mes: '2026-07',
    total: 0,
    porCategoria: [],
  })),
  criarMaterial: vi.fn(async () => ({})),
  excluirMaterial: vi.fn(),
  listarAlertasMateriais: vi.fn(async () => []),
  listarMateriais: vi.fn(async () => []),
}));

const pacienteId = '690a5dde-a2b4-4cdd-af2e-7e0cd4e4a816';

function renderPage() {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MemoryRouter initialEntries={[`/pacientes/${pacienteId}/materiais`]}>
        <Routes>
          <Route path="/pacientes/:id/materiais" element={<MateriaisPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('MateriaisPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuthStore.getState().setSession('access-token', {
      id: 'd7d7308f-29b6-4c7a-8f76-60f63f17dc71',
      email: 'familia@example.com',
      tipo: 'familia',
      perfilCompleto: true,
      emailVerificado: true,
      mfaAtivo: false,
    });
  });

  it('configura lembrete recorrente sem sugerir compra automatica', async () => {
    renderPage();
    const user = userEvent.setup();

    expect(
      await screen.findByText(
        'O sistema apenas lembra a família; nenhuma compra é feita automaticamente.',
      ),
    ).toBeInTheDocument();
    await user.type(screen.getByLabelText('Nome'), 'Gaze esteril');
    await user.type(screen.getByLabelText('Quantidade comprada'), '12');
    await user.click(screen.getByRole('checkbox', { name: /Lembrete de recompra recorrente/ }));
    await user.clear(screen.getByLabelText('Repetir a cada quantos dias'));
    await user.type(screen.getByLabelText('Repetir a cada quantos dias'), '21');
    await user.type(screen.getByLabelText('Próxima recompra'), '2999-08-20');
    await user.click(screen.getByRole('button', { name: 'Salvar material' }));

    expect(vi.mocked(criarMaterial).mock.calls[0]?.[1]).toMatchObject({
      nome: 'Gaze esteril',
      quantidade: 12,
      recompraIntervaloDias: 21,
      proximaRecompraEm: '2999-08-20',
    });
  });
});
