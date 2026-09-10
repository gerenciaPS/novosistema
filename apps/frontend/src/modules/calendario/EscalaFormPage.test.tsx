import type { EscalaAssistencia, Paciente, PreviaEscalaAssistencia } from '@quero-cuidar/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { listarPacientes } from '@/modules/pacientes/paciente-api';
import { useAuthStore } from '@/stores/auth-store';
import { criarEscalaAssistencia, previsualizarEscalaAssistencia } from './calendario-api';
import { EscalaFormPage } from './EscalaFormPage';

vi.mock('@/modules/pacientes/paciente-api', () => ({ listarPacientes: vi.fn() }));
vi.mock('./calendario-api', () => ({
  atualizarEscalaAssistencia: vi.fn(),
  buscarEscalaAssistencia: vi.fn(),
  criarEscalaAssistencia: vi.fn(),
  previsualizarEscalaAssistencia: vi.fn(),
}));

const pacienteId = '690a5dde-a2b4-4cdd-af2e-7e0cd4e4a816';

describe('EscalaFormPage', () => {
  beforeEach(() => {
    useAuthStore.getState().setSession('token', {
      id: 'd7d7308f-29b6-4c7a-8f76-60f63f17dc71',
      email: 'familia@example.com',
      tipo: 'familia',
      perfilCompleto: true,
      emailVerificado: true,
      mfaAtivo: false,
    });
    vi.mocked(listarPacientes).mockResolvedValue([
      { id: pacienteId, nomeCompleto: 'Maria Assistida' } as Paciente,
    ]);
    vi.mocked(previsualizarEscalaAssistencia).mockResolvedValue({
      acao: 'criar',
      quantidadeEspacos: 60,
      quantidadeAtivos: 60,
      quantidadeFolgas: 0,
      totalHoras: 720,
      valorPrevisto: 0,
      escalasImpactadas: [],
      quantidadePlantoesImpactados: 0,
      podeConfirmar: true,
      mensagem: null,
      escalaComplementarId: null,
    } satisfies PreviaEscalaAssistencia);
    vi.mocked(criarEscalaAssistencia).mockResolvedValue({
      id: '140d8909-ab1f-4b20-810d-82f9316f913f',
      pacienteId,
      nome: 'Cobertura 24 horas',
      tipo: 'vinte_quatro_horas',
      dataInicio: '2026-09-09',
      dataFim: '2026-10-09',
      status: 'ativa',
      configuracao: {},
      quantidadeEspacos: 60,
    } satisfies EscalaAssistencia);
  });

  it('invalida o calendario do assistido antes de voltar para a grade', async () => {
    const user = userEvent.setup();
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: Number.POSITIVE_INFINITY } },
    });
    const calendarKey = ['calendario', pacienteId, 'periodo-antigo'];
    queryClient.setQueryData(calendarKey, { antigo: true });

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter
          initialEntries={[`/pacientes/${pacienteId}/escalas/nova?retornoData=2026-08-05`]}
        >
          <Routes>
            <Route path="/pacientes/:pacienteId/escalas/nova" element={<EscalaFormPage />} />
            <Route
              path="/pacientes/:pacienteId/calendario"
              element={<p>Calendario atualizado</p>}
            />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(await screen.findByRole('link', { name: 'Cancelar' })).toHaveAttribute(
      'href',
      `/pacientes/${pacienteId}/calendario?visao=mes&data=2026-08-05`,
    );
    await user.click(screen.getByRole('button', { name: 'Gerar escala no calendário' }));

    expect(await screen.findByText('Calendario atualizado')).toBeInTheDocument();
    await waitFor(() => expect(queryClient.getQueryState(calendarKey)?.isInvalidated).toBe(true));
  });
});
