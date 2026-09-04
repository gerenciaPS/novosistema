import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useAuthStore } from '@/stores/auth-store';
import { PerfilFamiliaPage } from './PerfilFamiliaPage';

const { buscarCep, getPerfil } = vi.hoisted(() => ({
  buscarCep: vi.fn(),
  getPerfil: vi.fn(),
}));

vi.mock('./perfil-api', () => ({ buscarCep, getPerfil, salvarPerfilFamilia: vi.fn() }));
vi.mock('@/lib/api', () => ({ refreshSession: vi.fn() }));

describe('PerfilFamiliaPage', () => {
  beforeEach(() => {
    buscarCep.mockReset();
    getPerfil.mockReset();
    getPerfil.mockResolvedValue(null);
    buscarCep.mockResolvedValue({
      cep: '01001000',
      logradouro: 'Praca da Se',
      bairro: 'Se',
      cidade: 'Sao Paulo',
      uf: 'SP',
    });
    useAuthStore.getState().setSession('access-token', {
      id: 'd7d7308f-29b6-4c7a-8f76-60f63f17dc71',
      email: 'familia@example.com',
      tipo: 'familia',
      perfilCompleto: false,
      emailVerificado: true,
      mfaAtivo: false,
    });
  });

  it('nao avanca sem os dados pessoais obrigatorios', async () => {
    const user = userEvent.setup();
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <PerfilFamiliaPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'Continuar' }));

    expect(await screen.findByText('Informe o nome completo')).toBeInTheDocument();
    expect(screen.getByText(/Etapa 1 de 3/)).toBeInTheDocument();
  });

  it('preenche o endereco quando o CEP fica completo', async () => {
    const user = userEvent.setup();
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <PerfilFamiliaPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await user.type(screen.getByLabelText('Nome completo'), 'Maria da Silva');
    await user.type(screen.getByLabelText('CPF'), '52998224725');
    await user.type(screen.getByLabelText('RG'), 'MG1234567');
    fireEvent.change(screen.getByLabelText('Data de nascimento'), {
      target: { value: '1985-05-20' },
    });
    await user.type(screen.getByLabelText('Telefone'), '31999999999');
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    await user.type(screen.getByLabelText('CEP'), '01001000');

    expect(await screen.findByDisplayValue('Praca da Se')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Sao Paulo')).toBeInTheDocument();
    expect(screen.getByDisplayValue('SP')).toBeInTheDocument();
  });
});
