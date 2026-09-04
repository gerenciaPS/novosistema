import type { Material } from '@quero-cuidar/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { consumirMaterial, listarMateriais } from './materiais-api';
import { MaterialConsumptionPanel } from './MaterialConsumptionPanel';

vi.mock('./materiais-api', () => ({ listarMateriais: vi.fn(), consumirMaterial: vi.fn() }));

const material: Material = {
  id: 'a4b572c0-c5cd-4e6a-b89e-05b60601140c',
  pacienteId: '690a5dde-a2b4-4cdd-af2e-7e0cd4e4a816',
  nome: 'Fralda geriatrica G',
  categoria: 'fralda',
  quantidade: 40,
  unidade: 'unidade',
  precoUnitario: 2.5,
  dataCompra: '2026-07-20',
  validade: null,
  observacoes: '',
  fotoUrl: null,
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

describe('MaterialConsumptionPanel', () => {
  it('registra consumo vinculado ao plantao', async () => {
    vi.mocked(listarMateriais).mockResolvedValue([material]);
    vi.mocked(consumirMaterial).mockResolvedValue({ id: 'f9ab44b7-922a-4b21-8592-ce5e1bba0b28' });
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MaterialConsumptionPanel
          pacienteId={material.pacienteId}
          plantaoId="d4858cf2-9620-43dd-b7d8-e5b572d353f0"
        />
      </QueryClientProvider>,
    );
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('Quantidade'), '2');
    await user.click(screen.getByRole('button', { name: 'Registrar' }));
    expect(consumirMaterial).toHaveBeenCalledWith(material.id, {
      plantaoId: 'd4858cf2-9620-43dd-b7d8-e5b572d353f0',
      quantidade: 2,
    });
  });
});
