import type { Paciente, PerfilFamilia } from '@quero-cuidar/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { listarPacientes } from '@/modules/pacientes/paciente-api';
import { getPerfil } from '@/modules/perfil/perfil-api';
import { useAuthStore } from '@/stores/auth-store';
import { HomePage } from './HomePage';

vi.mock('@/modules/pacientes/paciente-api', () => ({ listarPacientes: vi.fn() }));
vi.mock('@/modules/perfil/perfil-api', () => ({ getPerfil: vi.fn() }));

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('HomePage', () => {
  beforeEach(() => {
    useAuthStore.getState().setSession('access-token', {
      id: 'd7d7308f-29b6-4c7a-8f76-60f63f17dc71',
      email: 'familia@example.com',
      tipo: 'familia',
      perfilCompleto: true,
      emailVerificado: true,
      mfaAtivo: false,
    });
    vi.mocked(getPerfil).mockResolvedValue({
      id: 'd318cb27-960d-4da8-9f92-898ae6e44e6b',
      usuarioId: 'd7d7308f-29b6-4c7a-8f76-60f63f17dc71',
      nomeCompleto: 'Fernanda França Laudares',
    } as PerfilFamilia);
    vi.mocked(listarPacientes).mockResolvedValue([
      {
        id: 'd18c6211-c7fe-4e72-8847-ba09c9af055e',
        nomeCompleto: 'Maria Paciente de Teste',
      } as Paciente,
      {
        id: '0a3e22c9-cfa3-41f7-950d-a86ba34742cd',
        nomeCompleto: 'João Paciente de Teste',
      } as Paciente,
    ]);
  });

  it('mostra o nome do responsavel e as pessoas assistidas da familia', async () => {
    renderPage();

    expect(screen.getByText('Painel da familia')).toBeInTheDocument();
    expect(await screen.findByText('Fernanda França Laudares')).toBeInTheDocument();
    const lista = screen.getByRole('list', { name: 'Pessoas assistidas cadastradas' });
    expect(within(lista).getByText('Maria Paciente de Teste')).toBeInTheDocument();
    expect(within(lista).getByText('João Paciente de Teste')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver ou editar perfil' })).toHaveAttribute(
      'href',
      '/perfil/completar',
    );
  });

  it('separa a busca de profissionais em um card proprio', async () => {
    renderPage();

    const tituloBusca = await screen.findByRole('heading', { name: 'Buscar profissionais' });
    const cardBusca = tituloBusca.closest('section');
    expect(cardBusca).not.toBeNull();
    expect(
      within(cardBusca as HTMLElement).getByText(
        'Encontre cuidadores, técnicos e enfermeiros disponíveis.',
      ),
    ).toBeInTheDocument();
    expect(
      within(cardBusca as HTMLElement).getByRole('link', { name: 'Buscar profissionais' }),
    ).toHaveAttribute('href', '/buscar');

    const cardAssistido = screen
      .getByRole('heading', { name: 'Pessoa assistida' })
      .closest('section');
    expect(cardAssistido).not.toBeNull();
    expect(
      within(cardAssistido as HTMLElement).getByRole('link', {
        name: 'Gerenciar clientes assistidos',
      }),
    ).toHaveAttribute('href', '/pacientes');
    expect(
      within(cardAssistido as HTMLElement).queryByRole('link', { name: 'Buscar profissionais' }),
    ).not.toBeInTheDocument();
  });

  it('mantem a descricao atual quando nao existem pessoas assistidas', async () => {
    vi.mocked(listarPacientes).mockResolvedValue([]);
    renderPage();

    expect(
      await screen.findByText('Gerencie dados pessoais, necessidades de cuidado e contatos.'),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('list', { name: 'Pessoas assistidas cadastradas' }),
    ).not.toBeInTheDocument();
  });

  it('exibe a ajuda contextual dos cards por clique', async () => {
    renderPage();

    const ajudaPerfil = await screen.findByRole('button', { name: 'Ajuda sobre Meu perfil' });
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    fireEvent.click(ajudaPerfil);
    expect(screen.getByRole('tooltip')).toHaveTextContent(
      'Estes são os seus dados de cadastro na plataforma.',
    );
    fireEvent.keyDown(ajudaPerfil, { key: 'Escape' });
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });

  it.each([
    ['admin', 'Painel administrativo', 'Administração da plataforma.'],
    ['empresa', 'Painel da empresa', 'Conta empresarial.'],
  ] as const)(
    'identifica o painel de %s e nao oferece perfil inexistente',
    (tipo, rotulo, titulo) => {
      useAuthStore.getState().setSession('access-token', {
        id: crypto.randomUUID(),
        email: `${tipo}@example.com`,
        tipo,
        perfilCompleto: true,
        emailVerificado: true,
        mfaAtivo: false,
      });

      renderPage();

      expect(screen.getByText(rotulo)).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: titulo })).toBeInTheDocument();
      expect(screen.queryByRole('link', { name: 'Ver ou editar perfil' })).not.toBeInTheDocument();
    },
  );
});
