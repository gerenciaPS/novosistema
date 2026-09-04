import type { TransferenciaPaciente, Usuario } from '@quero-cuidar/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useAuthStore } from '@/stores/auth-store';
import {
  listarTransferenciasPaciente,
  responderTransferenciaPaciente,
  solicitarTransferenciaPaciente,
} from './paciente-api';
import { PatientTransferCenter } from './PatientTransferCenter';
import { PatientTransferRequestPanel } from './PatientTransferRequestPanel';

vi.mock('./paciente-api', () => ({
  listarTransferenciasPaciente: vi.fn(),
  responderTransferenciaPaciente: vi.fn(),
  solicitarTransferenciaPaciente: vi.fn(),
  cancelarTransferenciaPaciente: vi.fn(),
}));

const usuario: Usuario = {
  id: '03c2dd96-3a55-4cc8-b760-c8461a32d816',
  email: 'destino@example.com',
  tipo: 'familia',
  perfilCompleto: true,
  emailVerificado: true,
  mfaAtivo: false,
};
const transferencia: TransferenciaPaciente = {
  id: '7bbffb59-bb2c-45a3-a2bf-b5f068b035f6',
  pacienteId: 'd4858cf2-9620-43dd-b7d8-e5b572d353f0',
  familiaOrigemId: 'd7d7308f-29b6-4c7a-8f76-60f63f17dc71',
  familiaDestinoId: usuario.id,
  pacienteNome: 'Maria de Souza',
  familiaOrigemNome: 'Ana de Souza',
  motivo: 'Mudanca consentida da responsabilidade familiar.',
  status: 'pendente',
  criadoEm: '2026-07-27T12:00:00.000Z',
  expiraEm: '2026-08-03T12:00:00.000Z',
  respondidoEm: null,
};

function renderWithQuery(component: React.ReactNode) {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      {component}
    </QueryClientProvider>,
  );
}

describe('transferencia de cuidado', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuthStore.setState({ usuario });
  });

  it('permite que a familia de destino aceite a solicitacao recebida', async () => {
    vi.mocked(listarTransferenciasPaciente).mockResolvedValue([transferencia]);
    vi.mocked(responderTransferenciaPaciente).mockResolvedValue({
      ...transferencia,
      status: 'aceita',
    });
    const user = userEvent.setup();
    renderWithQuery(<PatientTransferCenter />);

    expect(await screen.findByText('Solicitada por Ana de Souza · Pendente')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Aceitar' }));
    expect(responderTransferenciaPaciente).toHaveBeenCalledWith(transferencia.id, true);
  });

  it('envia email e justificativa pela familia de origem', async () => {
    vi.mocked(solicitarTransferenciaPaciente).mockResolvedValue(transferencia);
    const user = userEvent.setup();
    renderWithQuery(<PatientTransferRequestPanel pacienteId={transferencia.pacienteId} />);

    await user.click(screen.getByRole('button', { name: 'Solicitar transferencia' }));
    await user.type(screen.getByLabelText('Email da familia de destino'), 'destino@example.com');
    await user.type(screen.getByLabelText('Motivo da transferencia'), transferencia.motivo);
    await user.click(screen.getByRole('button', { name: 'Enviar solicitacao' }));
    expect(solicitarTransferenciaPaciente).toHaveBeenCalledWith(transferencia.pacienteId, {
      emailDestino: 'destino@example.com',
      motivo: transferencia.motivo,
    });
  });
});
