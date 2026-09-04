import type { Plantao, SeriePlantao, Usuario } from '@quero-cuidar/shared';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

import { PlantaoRecurrence } from './PlantaoRecurrence';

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
const serie: SeriePlantao = {
  id: 'f8bf8bdc-8218-4c06-82cb-494739eca118',
  plantaoBaseId: plantao.id,
  familiaId: familia.id,
  profissionalId: profissional.id,
  intervaloDias: 14,
  totalOcorrencias: 6,
  status: 'pendente',
  solicitadoPor: familia.id,
  respondidoPor: null,
  criadoEm: '2026-07-27T18:00:00.000Z',
  respondidoEm: null,
  ocorrencias: [],
};

describe('serie recorrente de plantoes', () => {
  it('familia configura intervalo e quantidade finita', async () => {
    const onPropor = vi.fn();
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <PlantaoRecurrence
          isPending={false}
          plantao={plantao}
          serie={null}
          usuario={familia}
          onAceitar={vi.fn()}
          onPropor={onPropor}
          onRecusar={vi.fn()}
        />
      </MemoryRouter>,
    );

    await user.selectOptions(screen.getByLabelText('Repetir'), '14');
    await user.clear(screen.getByLabelText('Total de plantoes'));
    await user.type(screen.getByLabelText('Total de plantoes'), '6');
    await user.click(screen.getByRole('button', { name: 'Propor serie ao profissional' }));

    expect(onPropor).toHaveBeenCalledWith({ intervaloDias: 14, totalOcorrencias: 6 });
  });

  it('profissional responde a serie pendente', async () => {
    const onAceitar = vi.fn();
    const onRecusar = vi.fn();
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <PlantaoRecurrence
          isPending={false}
          plantao={plantao}
          serie={serie}
          usuario={profissional}
          onAceitar={onAceitar}
          onPropor={vi.fn()}
          onRecusar={onRecusar}
        />
      </MemoryRouter>,
    );

    await user.click(screen.getByRole('button', { name: 'Aceitar serie' }));
    await user.click(screen.getByRole('button', { name: 'Recusar serie' }));
    expect(onAceitar).toHaveBeenCalledWith(serie.id);
    expect(onRecusar).toHaveBeenCalledWith(serie.id);
  });
});
