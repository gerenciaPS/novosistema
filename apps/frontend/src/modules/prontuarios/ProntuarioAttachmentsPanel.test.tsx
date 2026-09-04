import type { AnexoProntuario } from '@quero-cuidar/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ProntuarioAttachmentsPanel } from './ProntuarioAttachmentsPanel';
import {
  listarAnexosProntuario,
  removerAnexoProntuario,
  uploadAnexoProntuario,
} from './prontuarios-api';

vi.mock('./prontuarios-api', () => ({
  listarAnexosProntuario: vi.fn(),
  removerAnexoProntuario: vi.fn(),
  uploadAnexoProntuario: vi.fn(),
}));

const prontuarioId = 'd832f40c-b35b-4bc4-bc94-d02182d20d2e';
const anexo: AnexoProntuario = {
  id: '66cb5ba1-bfee-41ce-b6ef-b6cb51737efe',
  prontuarioId,
  categoria: 'foto_clinica',
  nomeOriginal: 'pele-braco.jpg',
  mimeType: 'image/jpeg',
  tamanhoBytes: 1024,
  descricao: 'Antes do curativo.',
  criadoPor: '1a793924-4718-490f-a64f-d76527c81c8b',
  urlAssinada: 'https://signed.test/pele-braco.jpg',
  criadoEm: '2026-07-27T18:00:00.000Z',
};

function renderPanel(somenteLeitura = false) {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <ProntuarioAttachmentsPanel prontuarioId={prontuarioId} somenteLeitura={somenteLeitura} />
    </QueryClientProvider>,
  );
}

describe('ProntuarioAttachmentsPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(listarAnexosProntuario).mockResolvedValue([anexo]);
    vi.mocked(uploadAnexoProntuario).mockResolvedValue(anexo);
    vi.mocked(removerAnexoProntuario).mockResolvedValue(undefined);
  });

  it('exibe imagem privada e link temporario em modo leitura', async () => {
    renderPanel(true);

    expect(
      await screen.findByRole('img', { name: 'Anexo clínico: pele-braco.jpg' }),
    ).toHaveAttribute('src', anexo.urlAssinada);
    expect(screen.getByRole('link', { name: 'Abrir arquivo' })).toHaveAttribute(
      'href',
      anexo.urlAssinada,
    );
    expect(screen.queryByLabelText('Adicionar arquivo')).not.toBeInTheDocument();
  });

  it('envia arquivo com categoria e descricao durante o plantao', async () => {
    vi.mocked(listarAnexosProntuario).mockResolvedValue([]);
    renderPanel();
    const user = userEvent.setup();
    const file = new File([new Uint8Array([255, 216, 255, 217])], 'pele.jpg', {
      type: 'image/jpeg',
    });

    await user.type(await screen.findByLabelText('Descrição'), 'Antes do curativo.');
    await user.upload(screen.getByLabelText('Adicionar arquivo'), file);

    expect(uploadAnexoProntuario).toHaveBeenCalledWith(
      prontuarioId,
      file,
      'foto_clinica',
      'Antes do curativo.',
    );
  });

  it('recusa formato inseguro antes do upload', async () => {
    vi.mocked(listarAnexosProntuario).mockResolvedValue([]);
    renderPanel();
    const user = userEvent.setup({ applyAccept: false });

    await user.upload(
      await screen.findByLabelText('Adicionar arquivo'),
      new File(['<svg/>'], 'imagem.svg', { type: 'image/svg+xml' }),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Escolha uma imagem JPEG, PNG, WebP ou um PDF.',
    );
    expect(uploadAnexoProntuario).not.toHaveBeenCalled();
  });

  it('remove anexo enquanto o prontuario esta editavel', async () => {
    renderPanel();
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Remover anexo pele-braco.jpg' }));
    expect(removerAnexoProntuario).toHaveBeenCalledWith(prontuarioId, anexo.id);
  });
});
