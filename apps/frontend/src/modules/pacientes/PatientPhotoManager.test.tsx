import type { Paciente } from '@quero-cuidar/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { removerFotoPaciente, uploadFotoPaciente } from './paciente-api';
import { PatientPhotoManager } from './PatientPhotoManager';

vi.mock('./paciente-api', () => ({
  removerFotoPaciente: vi.fn(),
  uploadFotoPaciente: vi.fn(),
}));

const paciente = {
  id: 'd4858cf2-9620-43dd-b7d8-e5b572d353f0',
  nomeCompleto: 'Maria de Souza',
  fotoUrl: 'https://signed.test/foto.jpg',
} as Paciente;

function renderManager(value = paciente) {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <PatientPhotoManager paciente={value} />
    </QueryClientProvider>,
  );
}

describe('PatientPhotoManager', () => {
  it('exibe e remove a foto privada existente', async () => {
    vi.mocked(removerFotoPaciente).mockResolvedValue({ ...paciente, fotoUrl: null });
    renderManager();
    const user = userEvent.setup();

    expect(screen.getByRole('img', { name: 'Foto de Maria de Souza' })).toHaveAttribute(
      'src',
      'https://signed.test/foto.jpg',
    );
    await user.click(screen.getByRole('button', { name: 'Remover foto' }));
    expect(removerFotoPaciente).toHaveBeenCalledWith(paciente.id);
  });

  it('recusa arquivo acima de 5 MB antes de iniciar o upload', async () => {
    renderManager({ ...paciente, fotoUrl: null });
    const user = userEvent.setup();

    await user.upload(
      screen.getByLabelText('Adicionar foto'),
      new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'foto.jpg', { type: 'image/jpeg' }),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent('A foto deve ter no máximo 5 MB.');
    expect(uploadFotoPaciente).not.toHaveBeenCalled();
  });
});
