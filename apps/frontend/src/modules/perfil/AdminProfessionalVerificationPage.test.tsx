import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { DocumentoVerificacaoAdmin } from '@quero-cuidar/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AdminProfessionalVerificationPage } from './AdminProfessionalVerificationPage';
import { listarVerificacoesProfissionais, revisarDocumentoProfissional } from './perfil-api';

vi.mock('./perfil-api', () => ({
  listarVerificacoesProfissionais: vi.fn(),
  revisarDocumentoProfissional: vi.fn(),
}));

const document: DocumentoVerificacaoAdmin = {
  id: '5516b8de-a054-4db5-8b9a-b8228a72a617',
  usuarioId: 'd7d7308f-29b6-4c7a-8f76-60f63f17dc71',
  tipo: 'identificacao_frente',
  status: 'em_analise',
  motivoRejeicao: null,
  atualizadoEm: '2026-10-06T13:00:00.000Z',
  profissionalNome: 'Marina Oliveira Santos',
  profissionalEmail: 'marina@example.test',
  profissionalTipo: 'cuidador',
  arquivoUrl: 'https://storage.example.test/documento-assinado',
};

function renderPage() {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <AdminProfessionalVerificationPage />
    </QueryClientProvider>,
  );
}

describe('AdminProfessionalVerificationPage', () => {
  beforeEach(() => {
    vi.mocked(listarVerificacoesProfissionais).mockResolvedValue([document]);
    vi.mocked(revisarDocumentoProfissional).mockResolvedValue({
      id: document.id,
      status: 'aprovado',
    });
  });

  it('aprova um documento que esta em analise', async () => {
    renderPage();

    expect(await screen.findByText('Marina Oliveira Santos')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Rejeitar' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Aprovar' }));

    await waitFor(() =>
      expect(revisarDocumentoProfissional).toHaveBeenCalledWith(document.id, {
        status: 'aprovado',
        motivo: '',
      }),
    );
  });

  it('exige motivo suficiente antes de rejeitar', async () => {
    renderPage();

    await screen.findByText('Marina Oliveira Santos');
    fireEvent.change(screen.getByLabelText('Motivo, caso seja necessário rejeitar'), {
      target: { value: 'Arquivo ilegível; envie uma nova imagem.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Rejeitar' }));

    await waitFor(() =>
      expect(revisarDocumentoProfissional).toHaveBeenCalledWith(document.id, {
        status: 'rejeitado',
        motivo: 'Arquivo ilegível; envie uma nova imagem.',
      }),
    );
  });
});
