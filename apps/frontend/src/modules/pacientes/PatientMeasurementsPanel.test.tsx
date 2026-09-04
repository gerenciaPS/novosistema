import type { MedicaoPaciente } from '@quero-cuidar/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  criarMedicaoPaciente,
  excluirMedicaoPaciente,
  listarMedicoesPaciente,
} from './paciente-api';
import { PatientMeasurementsPanel } from './PatientMeasurementsPanel';

vi.mock('./paciente-api', () => ({
  criarMedicaoPaciente: vi.fn(),
  excluirMedicaoPaciente: vi.fn(),
  listarMedicoesPaciente: vi.fn(),
}));

const pacienteId = 'd4858cf2-9620-43dd-b7d8-e5b572d353f0';
const medicoes: MedicaoPaciente[] = [
  {
    id: '66cb5ba1-bfee-41ce-b6ef-b6cb51737efe',
    pacienteId,
    medidaEm: '2026-06-15',
    peso: 70,
    altura: 1.65,
    observacoes: 'Medição inicial.',
    criadoEm: '2026-06-15T12:00:00.000Z',
  },
  {
    id: 'f9ab44b7-922a-4b21-8592-ce5e1bba0b28',
    pacienteId,
    medidaEm: '2026-07-15',
    peso: 69.5,
    altura: 1.65,
    observacoes: '',
    criadoEm: '2026-07-15T12:00:00.000Z',
  },
];

function renderPanel() {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <PatientMeasurementsPanel pacienteId={pacienteId} />
    </QueryClientProvider>,
  );
}

describe('PatientMeasurementsPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(listarMedicoesPaciente).mockResolvedValue(medicoes);
    vi.mocked(criarMedicaoPaciente).mockResolvedValue(medicoes[1]!);
    vi.mocked(excluirMedicaoPaciente).mockResolvedValue(undefined);
  });

  it('exibe graficos acessiveis e a tabela longitudinal equivalente', async () => {
    renderPanel();

    expect(await screen.findByRole('img', { name: 'Peso: de 69.5 a 70 kg' })).toBeVisible();
    expect(screen.getByRole('img', { name: 'Altura: de 1.65 a 1.65 m' })).toBeVisible();
    expect(screen.getByText('69.5 kg')).toBeVisible();
    expect(screen.getByText('Medição inicial.')).toBeVisible();
  });

  it('registra uma nova medicao com observacoes', async () => {
    renderPanel();
    const user = userEvent.setup();
    await screen.findByText('69.5 kg');

    await user.type(screen.getByLabelText('Peso (kg)'), '68.8');
    await user.type(screen.getByLabelText('Observações'), 'Antes do almoço.');
    await user.click(screen.getByRole('button', { name: 'Adicionar medição' }));

    expect(criarMedicaoPaciente).toHaveBeenCalledWith(
      pacienteId,
      expect.objectContaining({ peso: 68.8, observacoes: 'Antes do almoço.' }),
    );
  });

  it('exclui uma medicao identificada pela data', async () => {
    renderPanel();
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Excluir medição de 2026-06-15' }));
    expect(excluirMedicaoPaciente).toHaveBeenCalledWith(pacienteId, medicoes[0]!.id);
  });
});
