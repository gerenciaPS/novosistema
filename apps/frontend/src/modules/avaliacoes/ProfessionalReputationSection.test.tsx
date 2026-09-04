import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { listarAvaliacoesPublicas, obterReputacaoProfissional } from './avaliacoes-api';
import { ProfessionalReputationSection } from './ProfessionalReputationSection';

vi.mock('./avaliacoes-api', () => ({
  listarAvaliacoesPublicas: vi.fn(),
  obterReputacaoProfissional: vi.fn(),
}));

describe('ProfessionalReputationSection', () => {
  it('exibe selo, indicadores e somente o comentario publico recebido', async () => {
    vi.mocked(obterReputacaoProfissional).mockResolvedValue({
      profissionalId: '5d6751cb-0c2f-4de4-a08d-8329d4743813',
      score: 4.6,
      selo: 'prata',
      mediaNotas: 4.7,
      totalAvaliacoes: 32,
      totalPlantoes: 55,
      taxaConclusao: 0.92,
      tempoMedioRespostaMin: 20,
      consistencia: 4.8,
      totalCancelamentos: 1,
      atualizadoEm: '2026-07-27T12:00:00.000Z',
    });
    vi.mocked(listarAvaliacoesPublicas).mockResolvedValue([
      {
        id: 'a4b572c0-c5cd-4e6a-b89e-05b60601140c',
        nota: 5,
        comentarioPublico: 'Cuidado atencioso e pontual.',
        respostaProfissional: 'Obrigado pela confiança.',
        respondidaEm: '2026-07-27T13:00:00.000Z',
        criadoEm: '2026-07-27T12:00:00.000Z',
      },
    ]);
    render(
      <QueryClientProvider client={new QueryClient()}>
        <ProfessionalReputationSection profissionalId="5d6751cb-0c2f-4de4-a08d-8329d4743813" />
      </QueryClientProvider>,
    );
    expect(await screen.findByText('Selo Prata')).toBeInTheDocument();
    expect(screen.getByText('Cuidado atencioso e pontual.')).toBeInTheDocument();
    expect(screen.getByText('Obrigado pela confiança.')).toBeInTheDocument();
    expect(screen.getByText('92%')).toBeInTheDocument();
  });
});
