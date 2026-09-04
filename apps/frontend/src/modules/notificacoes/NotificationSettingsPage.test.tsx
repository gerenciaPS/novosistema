import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useAuthStore } from '@/stores/auth-store';
import { NotificationSettingsPage } from './NotificationSettingsPage';
import { atualizarPreferenciasNotificacao, obterPreferenciasNotificacao } from './notificacoes-api';

vi.mock('./notificacoes-api', () => ({
  atualizarPreferenciasNotificacao: vi.fn(),
  inscreverWebPush: vi.fn(),
  obterPreferenciasNotificacao: vi.fn(),
}));

const preferencias = {
  push: true,
  email: true,
  whatsapp: false,
  resumoDiarioEmail: false,
  horarioResumo: 8,
  tiposSilenciados: [],
};

function renderPage() {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MemoryRouter>
        <NotificationSettingsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('NotificationSettingsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(obterPreferenciasNotificacao).mockResolvedValue(preferencias);
    vi.mocked(atualizarPreferenciasNotificacao).mockImplementation(async (input) => input);
    useAuthStore.getState().setSession('access-token', {
      id: 'd7d7308f-29b6-4c7a-8f76-60f63f17dc71',
      email: 'familia@example.com',
      tipo: 'familia',
      perfilCompleto: true,
      emailVerificado: true,
      mfaAtivo: false,
    });
  });

  it('ativa o resumo diario e salva o horario escolhido', async () => {
    renderPage();
    const user = userEvent.setup();

    await user.click(await screen.findByRole('checkbox', { name: /Resumo diário por email/ }));
    await user.selectOptions(screen.getByRole('combobox', { name: /Horário do resumo/ }), '9');
    await user.click(screen.getByRole('button', { name: 'Salvar preferencias' }));

    expect(vi.mocked(atualizarPreferenciasNotificacao).mock.calls[0]?.[0]).toEqual({
      ...preferencias,
      resumoDiarioEmail: true,
      horarioResumo: 9,
    });
  });

  it('mantem o resumo indisponivel quando o canal email esta desligado', async () => {
    vi.mocked(obterPreferenciasNotificacao).mockResolvedValue({
      ...preferencias,
      email: false,
    });
    renderPage();

    expect(await screen.findByRole('checkbox', { name: /Resumo diário por email/ })).toBeDisabled();
    expect(screen.getByRole('combobox', { name: /Horário do resumo/ })).toBeDisabled();
  });
});
