import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useAuthStore } from '@/stores/auth-store';
import { listarAvaliacoesRecebidas, responderAvaliacao } from './avaliacoes-api';
import { AvaliacoesRecebidasPage } from './AvaliacoesRecebidasPage';

vi.mock('./avaliacoes-api', () => ({
  listarAvaliacoesRecebidas: vi.fn(),
  responderAvaliacao: vi.fn(),
}));

function renderPage(initialEntry = '/avaliacoes') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/avaliacoes" element={<AvaliacoesRecebidasPage />} />
          <Route path="/login" element={<p>Página de login</p>} />
          <Route path="/painel" element={<p>Painel</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('AvaliacoesRecebidasPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuthStore.getState().clearSession();
  });

  it('exibe nota e separa os comentários público e privado recebidos', async () => {
    useAuthStore.getState().setSession('token', {
      id: 'd7d7308f-29b6-4c7a-8f76-60f63f17dc71',
      email: 'profissional@example.com',
      tipo: 'cuidador',
      perfilCompleto: true,
      emailVerificado: true,
      mfaAtivo: false,
    });
    const avaliacao = {
      id: 'a4b572c0-c5cd-4e6a-b89e-05b60601140c',
      plantaoId: 'd4858cf2-9620-43dd-b7d8-e5b572d353f0',
      tipo: 'familia_para_profissional' as const,
      nota: 4.8,
      comentarioPublico: 'Cuidado atencioso e pontual.',
      comentarioPrivado: 'Obrigado pela comunicação durante o plantão.',
      respostaProfissional: null,
      respondidaEm: null,
      criadoEm: '2026-07-27T12:00:00.000Z',
    };
    vi.mocked(listarAvaliacoesRecebidas)
      .mockResolvedValueOnce([avaliacao])
      .mockResolvedValueOnce([
        {
          ...avaliacao,
          respostaProfissional: 'Agradeço a confiança da família.',
          respondidaEm: '2026-07-27T13:00:00.000Z',
        },
      ]);
    vi.mocked(responderAvaliacao).mockResolvedValue({
      respondidaEm: '2026-07-27T13:00:00.000Z',
    });

    renderPage();

    expect(await screen.findByText('Cuidado atencioso e pontual.')).toBeInTheDocument();
    expect(screen.getByText('Obrigado pela comunicação durante o plantão.')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Comentário privado — visível somente para você' }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Nota 4.8 de 5')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver plantão relacionado' })).toHaveAttribute(
      'href',
      '/plantoes/d4858cf2-9620-43dd-b7d8-e5b572d353f0',
    );
    await userEvent.type(
      screen.getByRole('textbox', { name: 'Responder publicamente' }),
      'Agradeço a confiança da família.',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Publicar resposta' }));
    expect(responderAvaliacao).toHaveBeenCalledWith(avaliacao.id, {
      resposta: 'Agradeço a confiança da família.',
    });
    expect(await screen.findByText('Agradeço a confiança da família.')).toBeInTheDocument();
  });

  it('mostra o estado vazio quando ainda não há avaliações', async () => {
    useAuthStore.getState().setSession('token', {
      id: 'd7d7308f-29b6-4c7a-8f76-60f63f17dc71',
      email: 'familia@example.com',
      tipo: 'familia',
      perfilCompleto: true,
      emailVerificado: true,
      mfaAtivo: false,
    });
    vi.mocked(listarAvaliacoesRecebidas).mockResolvedValue([]);

    renderPage();

    expect(await screen.findByText('Nenhuma avaliação recebida')).toBeInTheDocument();
  });

  it('informa falha de carregamento sem expor detalhes técnicos', async () => {
    useAuthStore.getState().setSession('token', {
      id: 'd7d7308f-29b6-4c7a-8f76-60f63f17dc71',
      email: 'familia@example.com',
      tipo: 'familia',
      perfilCompleto: true,
      emailVerificado: true,
      mfaAtivo: false,
    });
    vi.mocked(listarAvaliacoesRecebidas).mockRejectedValue(new Error('database unavailable'));

    renderPage();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível carregar as avaliações recebidas.',
    );
  });

  it('redireciona sessão ausente para o login sem consultar a API', async () => {
    renderPage();

    expect(await screen.findByText('Página de login')).toBeInTheDocument();
    expect(listarAvaliacoesRecebidas).not.toHaveBeenCalled();
  });
});
