import type { BuscaProfissionaisResponse, ProfissionalPublico } from '@quero-cuidar/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { buscarProfissionais } from '@/modules/profissionais/profissionais-api';
import { ProfessionalPicker } from './ProfessionalPicker';

vi.mock('@/modules/profissionais/profissionais-api', () => ({
  buscarProfissionais: vi.fn(),
}));

const profissional: ProfissionalPublico = {
  id: '4cb63cd6-c3a8-45fd-8f58-08831ca2bc3c',
  usuarioId: '5d6751cb-0c2f-4de4-a08d-8329d4743813',
  codigoPublico: 'QC-B6D97F2C',
  tipo: 'tecnico',
  categoriaAtuacao: 'plantao',
  profissao: 'tecnico',
  especialidade: 'Cuidados paliativos',
  nomeCompleto: 'Marina Oliveira Santos',
  cidade: 'São Paulo',
  uf: 'SP',
  formacao: 'Técnico em enfermagem',
  experienciaAnos: 5,
  experienciaProfissional: 'Experiência em cuidado domiciliar.',
  locaisTrabalho: [],
  casosClinicos: [],
  cursos: [],
  especializacoes: [],
  bio: 'Profissional dedicada ao cuidado humanizado.',
  modoTrabalho: 'Rotina organizada.',
  valorHora: 45,
  valorPlantao: null,
  raioAtuacaoKm: 50,
  disponibilidade: [],
  fotoUrl: null,
  videoApresentacaoUrl: null,
  score: 4.8,
  selo: 'prata',
  totalPlantoes: 12,
  participaPlantoes: true,
};

const response: BuscaProfissionaisResponse = {
  data: [
    {
      profissional,
      distanciaKm: 4.2,
      disponivel: true,
      motivoIndisponibilidade: null,
      favorito: true,
    },
  ],
  paginacao: { pagina: 1, tamanhoPagina: 50, total: 1, totalPaginas: 1 },
};

function PickerHarness() {
  const [selected, setSelected] = useState<ProfissionalPublico | null>(null);
  return (
    <ProfessionalPicker
      fim="2026-07-27T16:00"
      inicio="2026-07-27T08:00"
      pacienteId="d4858cf2-9620-43dd-b7d8-e5b572d353f0"
      value={selected}
      onChange={setSelected}
    />
  );
}

function renderPicker() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <PickerHarness />
    </QueryClientProvider>,
  );
}

describe('ProfessionalPicker', () => {
  it('encontra e seleciona o profissional sem solicitar o identificador interno', async () => {
    vi.mocked(buscarProfissionais).mockResolvedValue(response);
    const user = userEvent.setup();
    renderPicker();

    expect(screen.queryByText('ID do profissional')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Encontre por nome/ }));

    expect(await screen.findByText('Marina Oliveira Santos')).toBeInTheDocument();
    expect(screen.getByText('QC-B6D97F2C')).toBeInTheDocument();
    expect(screen.queryByText(profissional.usuarioId)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Selecionar' }));

    expect(screen.getByText('Profissional selecionado')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Trocar' })).toBeInTheDocument();
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
  });

  it('combina nome, categoria e favoritos nos filtros da busca', async () => {
    vi.mocked(buscarProfissionais).mockResolvedValue(response);
    const user = userEvent.setup();
    renderPicker();

    await user.click(screen.getByRole('button', { name: /Encontre por nome/ }));
    await screen.findByText('Marina Oliveira Santos');
    await user.type(screen.getByRole('searchbox'), 'Marina');
    await user.selectOptions(screen.getByLabelText('Categoria profissional'), 'tecnico');
    await user.click(screen.getByRole('button', { name: 'Favoritos' }));

    await waitFor(() =>
      expect(buscarProfissionais).toHaveBeenLastCalledWith(
        expect.objectContaining({
          termo: 'Marina',
          tipo: 'tecnico',
          apenasFavoritos: true,
          apenasPlantoes: true,
          disponibilidadeEm: '2026-07-27T11:00:00.000Z',
          disponibilidadeAte: '2026-07-27T19:00:00.000Z',
        }),
      ),
    );
  });

  it('orienta a selecionar a pessoa assistida antes de abrir a busca', () => {
    const queryClient = new QueryClient();
    render(
      <QueryClientProvider client={queryClient}>
        <ProfessionalPicker
          fim="2026-07-27T16:00"
          inicio="2026-07-27T08:00"
          pacienteId=""
          value={null}
          onChange={vi.fn()}
        />
      </QueryClientProvider>,
    );

    expect(screen.getByRole('button', { name: /Selecione primeiro/ })).toBeDisabled();
  });

  it('impede selecionar profissional com conflito de agenda', async () => {
    vi.mocked(buscarProfissionais).mockResolvedValue({
      ...response,
      data: [
        {
          ...response.data[0]!,
          disponivel: false,
          motivoIndisponibilidade: 'conflito_agenda',
        },
      ],
    });
    const user = userEvent.setup();
    renderPicker();

    await user.click(screen.getByRole('button', { name: /Encontre por nome/ }));

    expect(await screen.findByText('Já possui plantão confirmado nesse horário')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Indisponível' })).toBeDisabled();
  });
});
