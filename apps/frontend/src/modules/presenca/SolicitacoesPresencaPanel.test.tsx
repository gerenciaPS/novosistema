import type { SolicitacaoPresencaExcepcional } from '@quero-cuidar/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { listarSolicitacoesPresenca, responderSolicitacaoPresenca } from './presenca-api';
import { SolicitacoesPresencaPanel } from './SolicitacoesPresencaPanel';

vi.mock('./presenca-api', () => ({
  listarSolicitacoesPresenca: vi.fn(),
  responderSolicitacaoPresenca: vi.fn(),
}));

const base: SolicitacaoPresencaExcepcional = {
  id: '75ab9b60-32d9-4d30-8f7c-b9b69cd4d95b',
  plantaoId: 'a42cbce0-23f2-492f-b11c-200541c0657c',
  profissionalId: '28bf851d-1a02-4080-a18a-6ee474f33fe5',
  tipo: 'checkin',
  motivo: 'A janela regular foi encerrada durante uma falha de conexao.',
  fotoPath: 'presencas/a42cbce0/foto-checkin.jpg',
  latitude: -19.9191,
  longitude: -43.9386,
  distanciaMetros: 12,
  precisaoMetros: 5,
  status: 'pendente',
  solicitadoEm: '2026-07-27T15:00:00.000Z',
  lembreteEm: '2026-07-27T15:15:00.000Z',
  expiraEm: '2026-07-27T15:30:00.000Z',
  lembreteEnviadoEm: '2026-07-27T15:15:00.000Z',
  respondidoEm: null,
  respondidoPor: null,
};

function renderPanel() {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <SolicitacoesPresencaPanel plantaoId={base.plantaoId} />
    </QueryClientProvider>,
  );
}

describe('SolicitacoesPresencaPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(responderSolicitacaoPresenca).mockResolvedValue(base);
  });

  it('exibe o prazo, o lembrete e as acoes somente para a solicitacao pendente', async () => {
    vi.mocked(listarSolicitacoesPresenca).mockResolvedValue([
      base,
      {
        ...base,
        id: '19788e25-2939-451d-a481-7cc1fc5816f9',
        status: 'expirada',
        lembreteEnviadoEm: null,
        respondidoEm: '2026-07-27T15:30:00.000Z',
      },
    ]);

    renderPanel();

    expect(await screen.findByText(/Responder ate/)).toBeInTheDocument();
    expect(screen.getByText('Lembrete de resposta enviado.')).toBeInTheDocument();
    expect(screen.getByText(/Prazo encerrado/)).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /Aprovar|Recusar/ })).toHaveLength(2);
  });
});
