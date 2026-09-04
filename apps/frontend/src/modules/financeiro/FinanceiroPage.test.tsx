import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

import { useAuthStore } from '@/stores/auth-store';
import {
  buscarExtratoFamilia,
  buscarExtratoProfissional,
  buscarProjecaoSemanal,
  buscarResumoFamilia,
  buscarResumoProfissional,
} from './financeiro-api';
import { FinanceiroPage } from './FinanceiroPage';

vi.mock('./financeiro-api', () => ({
  buscarResumoFamilia: vi.fn(),
  buscarExtratoFamilia: vi.fn(),
  buscarResumoProfissional: vi.fn(),
  buscarExtratoProfissional: vi.fn(),
  buscarProjecaoSemanal: vi.fn(),
}));

describe('FinanceiroPage', () => {
  it('mostra resumo mensal e extrato da familia', async () => {
    useAuthStore.getState().setSession('token', {
      id: 'd7d7308f-29b6-4c7a-8f76-60f63f17dc71',
      email: 'familia@example.com',
      tipo: 'familia',
      perfilCompleto: true,
      emailVerificado: true,
      mfaAtivo: false,
    });
    vi.mocked(buscarResumoFamilia).mockImplementation(async (mes) => ({
      mes,
      totalPago: mes === '2026-07' ? 200 : 150,
      totalEstornado: 0,
      totalPendente: 0,
      quantidadePagos: 1,
      quantidadeEstornos: 0,
      quantidadePendentes: 0,
    }));
    vi.mocked(buscarExtratoFamilia).mockResolvedValue([
      {
        pagamentoId: 'a4b572c0-c5cd-4e6a-b89e-05b60601140c',
        plantaoId: 'd4858cf2-9620-43dd-b7d8-e5b572d353f0',
        inicio: '2026-07-15T12:00:00.000Z',
        metodo: 'PIX',
        statusPagamento: 'RECEIVED',
        statusPlantao: 'finalizado',
        valorBruto: 200,
        taxaPlataforma: 30,
        taxaSelo: 'sem_selo',
        taxaPercentual: 0.15,
        taxaPolitica: 'selo_versionada',
        valorLiquido: 170,
        repasseStatus: 'concluido',
        estornoStatus: 'nenhum',
        pagoEm: '2026-07-15T12:01:00.000Z',
        transferidoEm: '2026-07-17T12:00:00.000Z',
      },
    ]);
    vi.mocked(buscarResumoProfissional).mockRejectedValue(new Error('nao chamado'));
    vi.mocked(buscarExtratoProfissional).mockRejectedValue(new Error('nao chamado'));
    vi.mocked(buscarProjecaoSemanal).mockRejectedValue(new Error('nao chamado'));

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/financeiro/familia?mes=2026-07']}>
          <FinanceiroPage perfil="familia" />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(await screen.findByRole('heading', { name: 'Gastos da familia' })).toBeInTheDocument();
    expect(await screen.findByText('1 plantoes pagos')).toBeInTheDocument();
    expect(await screen.findByRole('region', { name: 'Comparação mensal' })).toHaveTextContent(
      /R\$\s50,00 a mais/,
    );
    expect(screen.getByText('33,3% de variação')).toBeInTheDocument();
    expect(buscarResumoFamilia).toHaveBeenCalledWith('2026-06');
    expect(screen.getByRole('button', { name: 'Exportar CSV' })).toBeEnabled();
    expect(screen.getByRole('link', { name: /Ver plantao de/ })).toHaveAttribute(
      'href',
      '/plantoes/d4858cf2-9620-43dd-b7d8-e5b572d353f0',
    );
  });
});
