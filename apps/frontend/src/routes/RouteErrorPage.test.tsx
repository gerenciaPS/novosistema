import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';

import { RouteErrorPage } from './RouteErrorPage';

describe('RouteErrorPage', () => {
  it('explica a falha e oferece atualizacao e retorno seguro', () => {
    render(
      <MemoryRouter>
        <RouteErrorPage />
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: 'Esta página não carregou' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Voltar' })).toHaveAttribute('href', '/painel');
    expect(screen.getByRole('button', { name: 'Atualizar página' })).toBeInTheDocument();
  });

  it('permite voltar ao login quando uma pagina publica falha', () => {
    render(
      <MemoryRouter>
        <RouteErrorPage returnTo="/login" />
      </MemoryRouter>,
    );

    expect(screen.getByRole('link', { name: 'Voltar' })).toHaveAttribute('href', '/login');
  });
});
