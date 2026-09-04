import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useAuthStore } from '@/stores/auth-store';
import { listarNotificacoes } from './notificacoes-api';
import { NotificationBadge } from './NotificationBadge';

const realtime = vi.hoisted(() => {
  const state: { change?: () => void } = {};
  const on = vi.fn();
  const subscribe = vi.fn();
  const channel = { on, subscribe };
  on.mockImplementation((_event, _filter, handler: () => void) => {
    state.change = handler;
    return channel;
  });
  subscribe.mockImplementation(() => channel);
  const setAuth = vi.fn(async () => undefined);
  const removeChannel = vi.fn(async () => undefined);
  const client = {
    realtime: { setAuth },
    channel: vi.fn(() => channel),
    removeChannel,
  };
  return { state, channel, client, setAuth, removeChannel };
});

vi.mock('./notificacoes-api', () => ({ listarNotificacoes: vi.fn() }));
vi.mock('@/lib/supabase-storage', () => ({
  getSupabaseClient: vi.fn(async () => realtime.client),
}));

const notificacao = {
  id: 'a4b572c0-c5cd-4e6a-b89e-05b60601140c',
  tipo: 'estoque_critico' as const,
  titulo: 'Estoque critico',
  mensagem: 'Reponha as fraldas.',
  canal: 'plataforma' as const,
  plantaoId: null,
  payload: {},
  lidaEm: null,
  criadaEm: '2026-07-27T12:00:00.000Z',
};

describe('NotificationBadge', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    realtime.state.change = undefined;
    useAuthStore.getState().setSession('access-token', {
      id: 'd7d7308f-29b6-4c7a-8f76-60f63f17dc71',
      email: 'familia@example.com',
      tipo: 'familia',
      perfilCompleto: true,
      emailVerificado: true,
      mfaAtivo: false,
    });
  });

  it('mostra a quantidade de notificacoes nao lidas', async () => {
    vi.mocked(listarNotificacoes).mockResolvedValue([notificacao]);
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <NotificationBadge />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(await screen.findByRole('link', { name: 'Notificacoes, 1 nao lidas' })).toHaveAttribute(
      'href',
      '/notificacoes',
    );
  });

  it('refaz a consulta ao receber evento e remove o canal ao desmontar', async () => {
    vi.mocked(listarNotificacoes).mockResolvedValue([notificacao]);
    const queryClient = new QueryClient();
    const view = render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <NotificationBadge />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    await screen.findByRole('link', { name: 'Notificacoes, 1 nao lidas' });
    await waitFor(() => expect(realtime.setAuth).toHaveBeenCalledWith('access-token'));

    act(() => realtime.state.change?.());
    await waitFor(() => expect(listarNotificacoes).toHaveBeenCalledTimes(2));
    view.unmount();
    await waitFor(() => expect(realtime.removeChannel).toHaveBeenCalledWith(realtime.channel));
  });
});
