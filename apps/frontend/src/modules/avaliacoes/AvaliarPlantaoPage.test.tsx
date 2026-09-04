import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

import { buscarPlantao } from '@/modules/plantoes/plantao-api';
import { useAuthStore } from '@/stores/auth-store';
import { criarAvaliacao } from './avaliacoes-api';
import { AvaliarPlantaoPage } from './AvaliarPlantaoPage';

vi.mock('@/modules/plantoes/plantao-api', () => ({ buscarPlantao: vi.fn() }));
vi.mock('./avaliacoes-api', () => ({ criarAvaliacao: vi.fn() }));

describe('AvaliarPlantaoPage', () => {
  it('envia avaliacao de um plantao finalizado e confirma o registro', async () => {
    useAuthStore.getState().setSession('token', {
      id: 'd7d7308f-29b6-4c7a-8f76-60f63f17dc71',
      email: 'familia@example.com',
      tipo: 'familia',
      perfilCompleto: true,
      emailVerificado: true,
      mfaAtivo: false,
    });
    vi.mocked(buscarPlantao).mockResolvedValue({ status: 'finalizado' } as never);
    vi.mocked(criarAvaliacao).mockResolvedValue({
      id: 'a4b572c0-c5cd-4e6a-b89e-05b60601140c',
    });
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={['/plantoes/d4858cf2-9620-43dd-b7d8-e5b572d353f0/avaliar']}>
          <Routes>
            <Route path="/plantoes/:id/avaliar" element={<AvaliarPlantaoPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    const user = userEvent.setup();
    await user.clear(await screen.findByLabelText('Nota de 0 a 5'));
    await user.type(screen.getByLabelText('Nota de 0 a 5'), '4.5');
    await user.type(screen.getByLabelText(/Comentario publico/), 'Excelente cuidado.');
    await user.click(screen.getByRole('button', { name: 'Enviar avaliacao' }));
    expect(
      await screen.findByRole('heading', { name: 'Avaliacao registrada' }),
    ).toBeInTheDocument();
    expect(criarAvaliacao).toHaveBeenCalledWith(
      'd4858cf2-9620-43dd-b7d8-e5b572d353f0',
      expect.objectContaining({ nota: 4.5, comentarioPublico: 'Excelente cuidado.' }),
    );
  });
});
