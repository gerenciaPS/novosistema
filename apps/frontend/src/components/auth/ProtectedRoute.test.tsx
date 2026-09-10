import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useAuthStore } from '@/stores/auth-store';
import { RoleRoute } from './ProtectedRoute';

describe('RoleRoute', () => {
  beforeEach(() => useAuthStore.getState().clearSession());

  it('redireciona antes de montar uma tela de outro perfil', async () => {
    useAuthStore.getState().setSession('token', {
      id: '75439aa4-b6e4-4517-b8c6-6f7040c77cf3',
      email: 'profissional@example.com',
      tipo: 'cuidador',
      perfilCompleto: true,
      emailVerificado: true,
      mfaAtivo: false,
    });
    const onMount = vi.fn();
    function FamilyScreen() {
      onMount();
      return <p>Tela da família</p>;
    }

    render(
      <MemoryRouter initialEntries={['/pacientes']}>
        <Routes>
          <Route
            path="/pacientes"
            element={
              <RoleRoute allowed={['familia']}>
                <FamilyScreen />
              </RoleRoute>
            }
          />
          <Route path="/painel" element={<p>Painel autorizado</p>} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByText('Painel autorizado')).toBeInTheDocument();
    expect(onMount).not.toHaveBeenCalled();
  });
});
