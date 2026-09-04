import type { ProntuarioCompleto } from '@quero-cuidar/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useAuthStore } from '@/stores/auth-store';
import { baixarProntuarioPdf } from './prontuario-pdf';
import { buscarProntuarioCompleto, listarAnexosProntuario } from './prontuarios-api';
import { ProntuarioPage } from './ProntuarioPage';

vi.mock('./prontuarios-api', () => ({
  atualizarProntuarioCompleto: vi.fn(),
  buscarProntuarioCompleto: vi.fn(),
  listarAnexosProntuario: vi.fn(),
  removerAnexoProntuario: vi.fn(),
  uploadAnexoProntuario: vi.fn(),
}));
vi.mock('./prontuario-pdf', () => ({ baixarProntuarioPdf: vi.fn() }));

const prontuario: ProntuarioCompleto = {
  id: 'd832f40c-b35b-4bc4-bc94-d02182d20d2e',
  plantaoId: 'd4858cf2-9620-43dd-b7d8-e5b572d353f0',
  pacienteId: 'c5f8e78f-8942-48ec-9f12-b5ca4dd71f95',
  profissionalId: '1a793924-4718-490f-a64f-d76527c81c8b',
  tipo: 'tipo1',
  status: 'finalizado',
  plantaoStatus: 'finalizado',
  variacaoPediatrica: false,
  completo: true,
  descricaoCuidado: 'Companhia e observação.',
  intercorrencias: '',
  tarefasExecutadas: true,
  dados: {
    estadoGeral: 'Estável.',
    nivelConsciencia: 'Alerta',
    humor: 'Calmo',
    segurancaAmbiente: ['ambiente iluminado'],
    riscoQueda: 'Baixo',
    avds: ['alimentação'],
    atividadesRealizadas: 'Leitura e caminhada.',
    confirmacaoTecnica: true,
  },
  pediatrico: null,
  template: {
    nome: 'Rotina domiciliar',
    orientacoesProfissional: 'Priorizar hidratacao.',
    atividadesSugeridas: ['Oferecer agua'],
    camposAdicionais: [
      {
        id: '04c73f42-3600-4a66-8854-5514c49ece0c',
        rotulo: 'Aceitacao alimentar',
        obrigatorio: true,
      },
    ],
    capturadoEm: '2026-07-27T09:59:00.000Z',
  },
  respostasTemplate: {
    '04c73f42-3600-4a66-8854-5514c49ece0c': 'Aceitou toda a refeicao.',
  },
  pacienteNome: 'Maria Souza',
  profissionalNome: 'Ana Cuidadora',
  criadoEm: '2026-07-27T10:00:00.000Z',
  atualizadoEm: '2026-07-27T22:00:00.000Z',
  assinadoEm: '2026-07-27T22:00:00.000Z',
  finalizadoEm: '2026-07-27T22:00:00.000Z',
};

function renderPage() {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MemoryRouter initialEntries={['/plantoes/d4858cf2-9620-43dd-b7d8-e5b572d353f0/prontuario']}>
        <Routes>
          <Route path="/plantoes/:id/prontuario" element={<ProntuarioPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('ProntuarioPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuthStore.getState().setSession('token', {
      id: 'fcf904e3-47df-437c-b13d-724218787a28',
      email: 'familia@example.com',
      tipo: 'familia',
      perfilCompleto: true,
      emailVerificado: true,
      mfaAtivo: false,
    });
    vi.mocked(buscarProntuarioCompleto).mockResolvedValue(prontuario);
    vi.mocked(listarAnexosProntuario).mockResolvedValue([]);
    vi.mocked(baixarProntuarioPdf).mockResolvedValue(undefined);
  });

  it('permite ao participante baixar a última versão salva do prontuário', async () => {
    renderPage();
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Baixar PDF' }));

    expect(baixarProntuarioPdf).toHaveBeenCalledWith(prontuario);
    expect(screen.getByText('O PDF inclui a última versão salva.')).toBeInTheDocument();
    expect(screen.getByText('Rotina domiciliar')).toBeInTheDocument();
    expect(screen.getByLabelText(/Aceitacao alimentar/)).toHaveValue('Aceitou toda a refeicao.');
  });

  it('exibe uma mensagem segura quando a geração do PDF falha', async () => {
    vi.mocked(baixarProntuarioPdf).mockRejectedValue(new Error('renderer failed'));
    renderPage();
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Baixar PDF' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível gerar o PDF do prontuário.',
    );
  });
});
