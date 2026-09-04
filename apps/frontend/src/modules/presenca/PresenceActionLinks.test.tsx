import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';

import { PresenceActionLinks } from './PresenceActionLinks';

describe('acoes de presenca do plantao', () => {
  it('oferece check-in apenas quando o plantao esta agendado', () => {
    render(
      <MemoryRouter>
        <PresenceActionLinks plantaoId="plantao-1" status="agendado" />
      </MemoryRouter>,
    );

    expect(screen.getByRole('link', { name: /fazer check-in/i })).toHaveAttribute(
      'href',
      '/plantoes/plantao-1/checkin',
    );
    expect(screen.queryByRole('link', { name: /check-out/i })).not.toBeInTheDocument();
  });

  it('libera prontuario e check-out durante o plantao', () => {
    render(
      <MemoryRouter>
        <PresenceActionLinks plantaoId="plantao-1" status="em_andamento" />
      </MemoryRouter>,
    );

    expect(screen.getByRole('link', { name: /preencher prontuario/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /fazer check-out/i })).toBeInTheDocument();
  });
});
