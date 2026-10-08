import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';

import { useAuthStore } from '@/stores/auth-store';
import { FinanceiroRedirect } from './FinanceiroRedirect';

function renderRedirect() {
  return render(
    <MemoryRouter initialEntries={['/financeiro']}>
      <Routes>
        <Route path="/financeiro" element={<FinanceiroRedirect />} />
        <Route path="/financeiro/familia" element={<p>financeiro familia</p>} />
        <Route path="/financeiro/profissional" element={<p>financeiro profissional</p>} />
        <Route path="/painel" element={<p>painel</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('FinanceiroRedirect', () => {
  beforeEach(() => useAuthStore.getState().clearSession());

  it('leva assistentes ao painel sem criar ciclo de redirecionamento', () => {
    useAuthStore.getState().setSession('access-token', {
      id: crypto.randomUUID(),
      email: 'assistente@example.com',
      tipo: 'assistente',
      perfilCompleto: true,
      emailVerificado: true,
      mfaAtivo: false,
    });

    renderRedirect();

    expect(screen.getByText('painel')).toBeInTheDocument();
  });

  it('mantem o acesso financeiro dos profissionais plantonistas', () => {
    useAuthStore.getState().setSession('access-token', {
      id: crypto.randomUUID(),
      email: 'tecnico@example.com',
      tipo: 'tecnico',
      perfilCompleto: true,
      emailVerificado: true,
      mfaAtivo: false,
    });

    renderRedirect();

    expect(screen.getByText('financeiro profissional')).toBeInTheDocument();
  });
});
