import type { EspacoEscalaCalendario } from '@quero-cuidar/shared';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { CalendarDayLanes } from './CalendarDayLanes';

function criarEspaco(
  id: string,
  tipoTurno: EspacoEscalaCalendario['tipoTurno'],
  inicio: string,
  fim: string,
): EspacoEscalaCalendario {
  return {
    id,
    escalaId: '140d8909-ab1f-4b20-810d-82f9316f913f',
    pacienteId: '690a5dde-a2b4-4cdd-af2e-7e0cd4e4a816',
    inicio,
    fim,
    duracaoHoras: 12,
    tipoTurno,
    status: 'vago',
    plantaoId: null,
    profissional: null,
    familiar: null,
    observacao: '',
    motivoDesativacao: null,
    pendencia: null,
    coberturaPendente: true,
    motivoPendencia: 'Plantão vago — precisa de plantonista',
    valorPrevisto: 0,
    financeiro: { status: 'nao_gerado', valor: 0 },
  };
}

describe('CalendarDayLanes', () => {
  it('destaca pendencia, mostra o cifrao e permite selecionar o bloco para soma', () => {
    const vago = criarEspaco(
      'e35ff533-2334-4a36-8bbe-f156c00155d7',
      'diurno_12h',
      '2026-08-05T07:00:00-03:00',
      '2026-08-05T19:00:00-03:00',
    );
    const onToggleSelection = vi.fn();
    render(
      <CalendarDayLanes
        espacos={[vago]}
        mostrarDiurno
        mostrarNoturno={false}
        onSelect={vi.fn()}
        onToggleSelection={onToggleSelection}
      />,
    );
    expect(screen.getByRole('button', { name: /07:00–19:00/ })).toHaveClass('ring-danger/70');
    expect(screen.getByTitle(/0,00/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Selecionar bloco para somar' }));
    expect(onToggleSelection).toHaveBeenCalledWith(vago);
  });

  it('mantem os turnos diurno e noturno em faixas distintas do mesmo dia', () => {
    const diurno = criarEspaco(
      'e35ff533-2334-4a36-8bbe-f156c00155d7',
      'diurno_12h',
      '2026-08-05T07:00:00-03:00',
      '2026-08-05T19:00:00-03:00',
    );
    const noturno = criarEspaco(
      '9d3c2c85-bf22-444b-a521-93625b08eb64',
      'noturno_12h',
      '2026-08-05T19:00:00-03:00',
      '2026-08-06T07:00:00-03:00',
    );

    render(
      <CalendarDayLanes
        compact
        espacos={[diurno, noturno]}
        mostrarDiurno
        mostrarNoturno
        onSelect={vi.fn()}
      />,
    );

    const faixaDia = screen.getByRole('region', { name: 'Faixa Dia' });
    const faixaNoite = screen.getByRole('region', { name: 'Faixa Noite' });
    expect(faixaDia.parentElement).toHaveClass('grid-cols-1');
    expect(within(faixaDia).getByRole('button', { name: /07:00–19:00/ })).toBeInTheDocument();
    expect(within(faixaNoite).getByRole('button', { name: /19:00–07:00/ })).toBeInTheDocument();
  });

  it('mostra a folga 12x36 bloqueada e sem alerta de vaga', () => {
    const folga = {
      ...criarEspaco(
        'b52a7380-9b81-4e52-a574-e6b8197f3135',
        'diurno_12h',
        '2026-08-06T07:00:00-03:00',
        '2026-08-06T19:00:00-03:00',
      ),
      status: 'folga_escala' as const,
    };

    render(
      <CalendarDayLanes
        espacos={[folga]}
        mostrarDiurno
        mostrarNoturno={false}
        onSelect={vi.fn()}
      />,
    );

    expect(screen.getByRole('button', { name: /Folga da escala 12x36/ })).toBeDisabled();
    expect(screen.queryByText('Precisa de plantonista')).not.toBeInTheDocument();
    expect(screen.queryByText('Cobertura pendente')).not.toBeInTheDocument();
  });

  it('resume horario e status no chip mensal e abre os detalhes pelo clique', () => {
    const vago = criarEspaco(
      'e35ff533-2334-4a36-8bbe-f156c00155d7',
      'diurno_12h',
      '2026-08-05T07:00:00-03:00',
      '2026-08-05T19:00:00-03:00',
    );
    const onSelect = vi.fn();

    render(
      <CalendarDayLanes
        compact
        espacos={[vago]}
        mostrarDiurno
        mostrarNoturno={false}
        onSelect={onSelect}
      />,
    );

    expect(screen.getByText('07-19')).toBeInTheDocument();
    expect(screen.getByText('Vago')).toBeInTheDocument();
    expect(screen.queryByText('Precisa de plantonista')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Editar plantão' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /07:00–19:00/ }));
    expect(onSelect).toHaveBeenCalledWith(vago);
  });
});
