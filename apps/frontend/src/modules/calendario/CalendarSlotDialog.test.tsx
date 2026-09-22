import type { EspacoEscalaCalendario } from '@quero-cuidar/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

import { CalendarSlotDialog } from './CalendarSlotDialog';

vi.mock('./calendario-api', () => ({
  atualizarHorarioEspaco: vi.fn(),
  atualizarObservacaoEspaco: vi.fn(),
  desativarEspaco: vi.fn(),
  escalarFamiliar: vi.fn(),
  reativarEspaco: vi.fn(),
  removerFamiliar: vi.fn(),
}));

const espaco: EspacoEscalaCalendario = {
  id: 'e35ff533-2334-4a36-8bbe-f156c00155d7',
  escalaId: '140d8909-ab1f-4b20-810d-82f9316f913f',
  pacienteId: '690a5dde-a2b4-4cdd-af2e-7e0cd4e4a816',
  inicio: '2026-10-10T10:00:00.000Z',
  fim: '2026-10-10T22:00:00.000Z',
  duracaoHoras: 12,
  tipoTurno: 'diurno_12h',
  status: 'aguardando_confirmacao',
  plantaoId: 'd4858cf2-9620-43dd-b7d8-e5b572d353f0',
  plantaoIds: ['d4858cf2-9620-43dd-b7d8-e5b572d353f0', 'aa0ba3c4-26f0-4591-b463-3629031e8e53'],
  profissional: {
    id: 'd078c72d-69e2-4fa7-9b3a-74e0ea3fa2a9',
    nome: 'Maria Cuidadora',
    categoria: 'cuidador',
    favorito: true,
    jaAtendeu: false,
    origem: 'plataforma',
  },
  profissionais: [
    {
      id: 'd078c72d-69e2-4fa7-9b3a-74e0ea3fa2a9',
      nome: 'Maria Cuidadora',
      categoria: 'cuidador',
      favorito: true,
      jaAtendeu: false,
      origem: 'plataforma',
    },
    {
      id: '4f18a444-bdda-43cb-9e11-f6fa4c817631',
      nome: 'Joana Técnica',
      categoria: 'tecnico',
      favorito: false,
      jaAtendeu: true,
      origem: 'plataforma',
    },
  ],
  familiar: {
    nome: 'Ana Familiar',
    vinculo: 'Filha',
    telefone: '11911111111',
  },
  familiares: [
    {
      nome: 'Ana Familiar',
      vinculo: 'Filha',
      telefone: '11911111111',
    },
  ],
  observacao: '',
  motivoDesativacao: null,
  pendencia: 'Aguardando resposta do profissional',
  coberturaPendente: false,
  motivoPendencia: null,
  valorPrevisto: 620,
  financeiro: { status: 'pendente', valor: 620 },
};

function renderizar() {
  return render(
    <MemoryRouter>
      <QueryClientProvider client={new QueryClient()}>
        <CalendarSlotDialog espaco={espaco} onClose={vi.fn()} />
      </QueryClientProvider>
    </MemoryRouter>,
  );
}

describe('CalendarSlotDialog', () => {
  it('edita um unico bloco e permite combinar profissionais com familiar', async () => {
    const user = userEvent.setup();
    renderizar();

    expect(screen.getByText(/Maria Cuidadora, Joana Técnica, Ana Familiar/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Adicionar profissional/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Adicionar familiar/ })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /Abrir contrato/ })).toHaveLength(2);
    expect(screen.getByRole('button', { name: /Cancelar ou desativar/ })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Editar horário/ }));

    expect(
      screen.getByRole('heading', { name: 'Editar somente este horário' }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Início')).toHaveValue('2026-10-10T07:00');
    expect(screen.getByLabelText('Fim')).toHaveValue('2026-10-10T19:00');
  });
});
