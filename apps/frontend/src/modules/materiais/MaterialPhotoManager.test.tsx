import type { Material } from '@quero-cuidar/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { MaterialPhotoManager } from './MaterialPhotoManager';
import { removerFotoMaterial, uploadFotoMaterial } from './materiais-api';

vi.mock('./materiais-api', () => ({
  removerFotoMaterial: vi.fn(),
  uploadFotoMaterial: vi.fn(),
}));

const material: Material = {
  id: 'a4b572c0-c5cd-4e6a-b89e-05b60601140c',
  pacienteId: '690a5dde-a2b4-4cdd-af2e-7e0cd4e4a816',
  nome: 'Fralda geriátrica G',
  categoria: 'fralda',
  quantidade: 40,
  unidade: 'unidade',
  precoUnitario: 2.5,
  dataCompra: '2026-07-20',
  validade: null,
  observacoes: '',
  fotoUrl: 'https://signed.test/fralda.jpg',
  recompraIntervaloDias: null,
  proximaRecompraEm: null,
  quantidadeConsumida: 2,
  quantidadeRestante: 38,
  consumoMedioDiario: 1,
  diasRestantes: 38,
  alertas: [],
  criadoEm: '2026-07-20T12:00:00.000Z',
  atualizadoEm: '2026-07-20T12:00:00.000Z',
};

function renderManager(value = material) {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MaterialPhotoManager material={value} />
    </QueryClientProvider>,
  );
}

describe('MaterialPhotoManager', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(uploadFotoMaterial).mockResolvedValue(material);
    vi.mocked(removerFotoMaterial).mockResolvedValue({ ...material, fotoUrl: null });
  });

  it('exibe e remove a foto privada existente', async () => {
    renderManager();
    const user = userEvent.setup();

    expect(
      screen.getByRole('img', { name: 'Foto do material Fralda geriátrica G' }),
    ).toHaveAttribute('src', material.fotoUrl);
    await user.click(screen.getByRole('button', { name: 'Remover foto' }));

    expect(removerFotoMaterial).toHaveBeenCalledWith(material.id);
  });

  it('envia uma imagem permitida', async () => {
    renderManager({ ...material, fotoUrl: null });
    const user = userEvent.setup();
    const file = new File([new Uint8Array([255, 216, 255, 217])], 'fralda.jpg', {
      type: 'image/jpeg',
    });

    await user.upload(screen.getByLabelText('Adicionar foto'), file);

    expect(uploadFotoMaterial).toHaveBeenCalledWith(material.id, file);
  });

  it('recusa formato inseguro antes do upload', async () => {
    renderManager({ ...material, fotoUrl: null });
    const user = userEvent.setup({ applyAccept: false });

    await user.upload(
      screen.getByLabelText('Adicionar foto'),
      new File(['<svg/>'], 'material.svg', { type: 'image/svg+xml' }),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Escolha uma imagem JPEG, PNG ou WebP.',
    );
    expect(uploadFotoMaterial).not.toHaveBeenCalled();
  });
});
