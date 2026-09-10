import type { CalendarioAssistencia, Paciente } from '@quero-cuidar/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

import { listarPacientes } from '@/modules/pacientes/paciente-api';
import { useAuthStore } from '@/stores/auth-store';
import { buscarCalendario, buscarPreferenciaValoresCalendario } from './calendario-api';
import { CalendarioPage } from './CalendarioPage';

vi.mock('@/modules/pacientes/paciente-api', () => ({ listarPacientes: vi.fn() }));
vi.mock('./calendario-api', () => ({
  buscarCalendario: vi.fn(),
  buscarPreferenciaValoresCalendario: vi.fn(),
  atualizarPreferenciaValoresCalendario: vi.fn(),
}));

const pacienteId = '690a5dde-a2b4-4cdd-af2e-7e0cd4e4a816';
const plantaoId = 'd4858cf2-9620-43dd-b7d8-e5b572d353f0';

describe('CalendarioPage', () => {
  it('mostra pessoa assistida, grade mensal, plantao e resumo financeiro', async () => {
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
    vi.mocked(buscarPreferenciaValoresCalendario).mockResolvedValue({
      exibirValores: 'sob_demanda',
    });
    vi.mocked(buscarCalendario).mockResolvedValue({
      paciente: { id: pacienteId, nome: 'Maria Assistida' },
      inicio: '2026-06-29T03:00:00.000Z',
      fim: '2026-08-10T03:00:00.000Z',
      fusoHorario: 'America/Sao_Paulo',
      visao: 'mes',
      escalas: [
        {
          id: '140d8909-ab1f-4b20-810d-82f9316f913f',
          pacienteId,
          nome: '12x36 diurna',
          tipo: 'doze_trinta_seis_diurna_dois',
          dataInicio: '2026-07-01',
          dataFim: '2026-07-31',
          status: 'ativa',
          configuracao: {},
          quantidadeEspacos: 1,
        },
      ],
      espacos: [
        {
          id: 'e35ff533-2334-4a36-8bbe-f156c00155d7',
          escalaId: '140d8909-ab1f-4b20-810d-82f9316f913f',
          pacienteId,
          inicio: '2026-07-20T10:00:00.000Z',
          fim: '2026-07-20T22:00:00.000Z',
          duracaoHoras: 12,
          tipoTurno: 'diurno_12h',
          status: 'confirmado',
          plantaoId,
          profissional: {
            id: 'e8e8409f-39c7-5d8b-9f87-71f74f28ed82',
            nome: 'Cuidadora Ana',
            categoria: 'cuidador',
            favorito: true,
            jaAtendeu: true,
            origem: 'plataforma',
          },
          familiar: null,
          observacao: '',
          motivoDesativacao: null,
          pendencia: null,
          coberturaPendente: false,
          motivoPendencia: null,
          valorPrevisto: 300,
          financeiro: { status: 'pago', valor: 300 },
        },
      ],
      plantoes: [
        {
          id: plantaoId,
          pacienteId,
          inicio: '2026-07-20T10:00:00.000Z',
          fim: '2026-07-20T22:00:00.000Z',
          duracaoHoras: 12,
          valorBruto: 300,
          tipoSolicitacao: 'convite_direto',
          modoEscala: 'livre',
          status: 'agendado',
          statusVisual: 'confirmado',
          pendencia: null,
          profissional: {
            id: 'e8e8409f-39c7-5d8b-9f87-71f74f28ed82',
            nome: 'Cuidadora Ana',
            categoria: 'cuidador',
            favorito: true,
            jaAtendeu: true,
            origem: 'plataforma',
          },
          financeiro: { status: 'pago', valor: 300 },
        },
      ],
      resumo: {
        quantidadeEspacos: 1,
        quantidadePlantoes: 1,
        quantidadeVagos: 0,
        quantidadeConfirmados: 1,
        quantidadeFamiliares: 0,
        quantidadeDesativados: 0,
        quantidadeFolgas: 0,
        totalHoras: 12,
        horasConfirmadas: 12,
        valorPrevisto: 300,
        valorPago: 300,
        valorPendente: 0,
        valorEstornado: 0,
        porProfissional: [],
      },
      coberturaPlanejadaDisponivel: true,
    } satisfies CalendarioAssistencia);
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter
          initialEntries={[`/pacientes/${pacienteId}/calendario?visao=mes&data=2026-07-15`]}
        >
          <Routes>
            <Route path="/pacientes/:pacienteId/calendario" element={<CalendarioPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(
      await screen.findByRole('heading', { name: 'Calendário de Maria Assistida' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Pessoa assistida' })).toHaveValue(pacienteId);
    const gradeMensal = await screen.findByTestId('calendar-month-view');
    expect(gradeMensal).toBeInTheDocument();
    expect(within(gradeMensal).getByRole('heading', { name: 'julho 2026' })).toBeInTheDocument();
    expect(within(gradeMensal).getByRole('button', { name: 'Mês anterior' })).toBeInTheDocument();
    expect(within(gradeMensal).getByRole('button', { name: 'Próximo mês' })).toBeInTheDocument();
    expect(within(gradeMensal).getAllByRole('gridcell')).toHaveLength(35);
    expect(screen.getByRole('link', { name: 'Editar escala' })).toHaveAttribute(
      'href',
      `/pacientes/${pacienteId}/escalas/140d8909-ab1f-4b20-810d-82f9316f913f/editar?retornoData=2026-07-15`,
    );
    expect(screen.getByRole('region', { name: 'Resumo do período' })).toHaveTextContent(
      /R\$\s*300,00/,
    );
    const blocosDoPlantao = screen.getAllByRole('button', {
      name: /Confirmado · Cuidadora Ana/,
    });
    expect(blocosDoPlantao).toHaveLength(2);
    expect(within(gradeMensal).getByText('07-19')).toBeInTheDocument();
    expect(within(gradeMensal).getByText('Cuidadora A.')).toBeInTheDocument();
    expect(within(gradeMensal).getByText('Cuidador(a)')).toBeInTheDocument();

    const blocoMensal = within(gradeMensal).getByRole('button', {
      name: /Confirmado · Cuidadora Ana/,
    });
    blocoMensal.focus();
    fireEvent.click(blocoMensal);
    const detalhe = screen.getByRole('dialog', { name: '07:00–19:00' });
    expect(detalhe).toBeInTheDocument();
    expect(within(detalhe).getByText('Quem está escalado')).toBeInTheDocument();
    expect(within(detalhe).getByText('Cuidadora Ana')).toBeInTheDocument();
    expect(within(detalhe).getByRole('button', { name: 'Fechar detalhes' })).toHaveFocus();

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: '07:00–19:00' })).not.toBeInTheDocument();
    expect(blocoMensal).toHaveFocus();
  });
});
