import type { Plantao, ReagendamentoPlantao, Usuario } from '@quero-cuidar/shared';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { PlantaoRescheduling } from './PlantaoRescheduling';

const familia: Usuario = {
  id: 'd7d7308f-29b6-4c7a-8f76-60f63f17dc71',
  email: 'familia@example.com',
  tipo: 'familia',
  perfilCompleto: true,
  emailVerificado: true,
  mfaAtivo: false,
};
const profissional: Usuario = {
  ...familia,
  id: '5d6751cb-0c2f-4de4-a08d-8329d4743813',
  email: 'profissional@example.com',
  tipo: 'cuidador',
};
const plantao: Plantao = {
  id: 'd4858cf2-9620-43dd-b7d8-e5b572d353f0',
  familiaId: familia.id,
  pacienteId: '690a5dde-a2b4-4cdd-af2e-7e0cd4e4a816',
  profissionalId: profissional.id,
  tipoSolicitacao: 'convite_direto',
  modoEscala: 'livre',
  status: 'agendado',
  inicio: '2099-08-10T11:00:00.000Z',
  fim: '2099-08-10T19:00:00.000Z',
  duracaoHoras: 8,
  valorBruto: 600,
  taxaPlataforma: 90,
  taxaSelo: 'sem_selo',
  taxaPercentual: 0.15,
  taxaPolitica: 'selo_versionada',
  valorLiquido: 510,
  alertaTrabalhista: false,
  aceiteRiscoId: null,
  criadoEm: '2026-07-27T18:00:00.000Z',
  atualizadoEm: '2026-07-27T18:00:00.000Z',
};
const reagendamento: ReagendamentoPlantao = {
  id: '390e1c84-f58d-4d2a-ac7c-b18e0ef99555',
  plantaoId: plantao.id,
  solicitadoPor: familia.id,
  inicioProposto: '2099-08-12T11:00:00.000Z',
  fimProposto: '2099-08-12T19:00:00.000Z',
  status: 'pendente',
  respondidoPor: null,
  criadoEm: '2026-07-27T18:00:00.000Z',
  respondidoEm: null,
};

describe('reagendamento de plantao', () => {
  it('familia propoe novo inicio preservando oito horas de duracao', async () => {
    const onPropor = vi.fn();
    const user = userEvent.setup();
    render(
      <PlantaoRescheduling
        isPending={false}
        plantao={plantao}
        reagendamentos={[]}
        usuario={familia}
        onAceitar={vi.fn()}
        onPropor={onPropor}
        onRecusar={vi.fn()}
      />,
    );

    await user.type(screen.getByLabelText('Novo inicio'), '2099-08-12T09:00');
    await user.click(screen.getByRole('button', { name: 'Propor novo horario' }));

    const input = onPropor.mock.calls[0]?.[0];
    expect(new Date(input.fimProposto).getTime() - new Date(input.inicioProposto).getTime()).toBe(
      8 * 3_600_000,
    );
  });

  it('profissional aceita ou mantem o horario atual', async () => {
    const onAceitar = vi.fn();
    const onRecusar = vi.fn();
    const user = userEvent.setup();
    render(
      <PlantaoRescheduling
        isPending={false}
        plantao={plantao}
        reagendamentos={[reagendamento]}
        usuario={profissional}
        onAceitar={onAceitar}
        onPropor={vi.fn()}
        onRecusar={onRecusar}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Aceitar novo horario' }));
    await user.click(screen.getByRole('button', { name: 'Manter horario atual' }));

    expect(onAceitar).toHaveBeenCalledWith(reagendamento.id);
    expect(onRecusar).toHaveBeenCalledWith(reagendamento.id);
  });
});
