import type { NegociacaoPlantao, Plantao, Usuario } from '@quero-cuidar/shared';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { PlantaoNegotiation } from './PlantaoNegotiation';

const profissional: Usuario = {
  id: '5d6751cb-0c2f-4de4-a08d-8329d4743813',
  email: 'profissional@example.com',
  tipo: 'cuidador',
  perfilCompleto: true,
  emailVerificado: true,
  mfaAtivo: false,
};

const plantao: Plantao = {
  id: 'd4858cf2-9620-43dd-b7d8-e5b572d353f0',
  familiaId: 'd7d7308f-29b6-4c7a-8f76-60f63f17dc71',
  pacienteId: '690a5dde-a2b4-4cdd-af2e-7e0cd4e4a816',
  profissionalId: profissional.id,
  tipoSolicitacao: 'convite_direto',
  modoEscala: 'livre',
  status: 'em_negociacao',
  inicio: '2026-07-20T11:00:00.000Z',
  fim: '2026-07-20T21:00:00.000Z',
  duracaoHoras: 10,
  valorBruto: 600,
  taxaPlataforma: 90,
  taxaSelo: 'sem_selo',
  taxaPercentual: 0.15,
  taxaPolitica: 'selo_versionada',
  valorLiquido: 510,
  alertaTrabalhista: false,
  aceiteRiscoId: null,
  criadoEm: '2026-07-16T12:00:00.000Z',
  atualizadoEm: '2026-07-16T12:00:00.000Z',
};

const proposta: NegociacaoPlantao = {
  id: 'a4b572c0-c5cd-4e6a-b89e-05b60601140c',
  plantaoId: plantao.id,
  rodada: 1,
  proponente: 'familia',
  valorProposto: 500,
  observacoes: '',
  status: 'proposta',
  criadoEm: '2026-07-16T12:00:00.000Z',
};

describe('PlantaoNegotiation', () => {
  it('exige confirmacao final antes de aceitar e travar o valor', async () => {
    const user = userEvent.setup();
    const onAceitar = vi.fn();
    render(
      <PlantaoNegotiation
        isPending={false}
        negociacoes={[proposta]}
        onAceitar={onAceitar}
        onPropor={vi.fn()}
        onRecusar={vi.fn()}
        plantao={plantao}
        usuario={profissional}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Aceitar proposta' }));
    expect(onAceitar).not.toHaveBeenCalled();
    expect(screen.getByText('Confirme o aceite definitivo')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Confirmar aceite definitivo' }));
    expect(onAceitar).toHaveBeenCalledWith(proposta.id);
  });

  it('permite contraproposta respeitando o piso exibido', async () => {
    const user = userEvent.setup();
    const onPropor = vi.fn();
    render(
      <PlantaoNegotiation
        isPending={false}
        negociacoes={[proposta]}
        onAceitar={vi.fn()}
        onPropor={onPropor}
        onRecusar={vi.fn()}
        plantao={plantao}
        usuario={profissional}
      />,
    );

    await user.type(screen.getByLabelText('Contraproposta'), '520');
    await user.click(screen.getByRole('button', { name: 'Enviar contraproposta' }));

    expect(onPropor).toHaveBeenCalledWith(520, '');
    expect(screen.getByText(/O menor valor permitido e/)).toHaveTextContent('R$ 420,00');
  });
});
