import type { ResultadoBuscaProfissional } from '@quero-cuidar/shared';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

import { ProfessionalCard } from './ProfessionalCard';

const result: ResultadoBuscaProfissional = {
  profissional: {
    id: '4cb63cd6-c3a8-45fd-8f58-08831ca2bc3c',
    usuarioId: '5d6751cb-0c2f-4de4-a08d-8329d4743813',
    codigoPublico: 'QC-B6D97F2C',
    tipo: 'assistente',
    categoriaAtuacao: 'assistente',
    profissao: 'psicologo',
    profissaoAssistente: 'psicologo',
    especialidade: 'Psicologia do envelhecimento',
    nomeCompleto: 'Marina Oliveira Santos',
    cidade: 'Sao Paulo',
    uf: 'SP',
    formacao: 'Psicologia',
    experienciaAnos: 5,
    experienciaProfissional: 'Experiencia em cuidado domiciliar.',
    locaisTrabalho: [],
    casosClinicos: ['Demencia'],
    cursos: [],
    especializacoes: [],
    bio: 'Profissional dedicada ao acompanhamento humanizado da pessoa assistida e da familia.',
    modoTrabalho: 'Atendimento organizado em conjunto com a familia.',
    valorHora: null,
    valorPlantao: null,
    raioAtuacaoKm: null,
    disponibilidade: [],
    fotoUrl: null,
    videoApresentacaoUrl: null,
    score: 0,
    selo: null,
    totalPlantoes: 0,
    participaPlantoes: false,
  },
  distanciaKm: 4.2,
  disponivel: false,
  motivoIndisponibilidade: 'fora_disponibilidade',
  favorito: true,
};

describe('card de profissional', () => {
  it('identifica assistente como acompanhamento fora da escala regular', () => {
    render(
      <MemoryRouter>
        <ProfessionalCard favoritePending={false} result={result} onFavorite={vi.fn()} />
      </MemoryRouter>,
    );

    expect(screen.getByText('Psicologo(a)')).toBeInTheDocument();
    expect(screen.getByText('Acompanhamento assistencial')).toBeInTheDocument();
    expect(screen.getByLabelText('Remover dos favoritos')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver perfil' })).toHaveAttribute(
      'href',
      `/profissionais/${result.profissional.usuarioId}`,
    );
  });

  it('sinaliza conflito de agenda no horario pesquisado', () => {
    render(
      <MemoryRouter>
        <ProfessionalCard
          favoritePending={false}
          result={{
            ...result,
            profissional: {
              ...result.profissional,
              tipo: 'cuidador',
              categoriaAtuacao: 'plantao',
              profissao: 'cuidador',
              profissaoAssistente: undefined,
              participaPlantoes: true,
            },
            motivoIndisponibilidade: 'conflito_agenda',
          }}
          onFavorite={vi.fn()}
        />
      </MemoryRouter>,
    );

    expect(screen.getByText('Conflito de agenda')).toBeInTheDocument();
  });

  it('explica quando o perfil corresponde a experiencia pesquisada', () => {
    render(
      <MemoryRouter>
        <ProfessionalCard
          experienciaBuscada="demencia"
          favoritePending={false}
          result={result}
          onFavorite={vi.fn()}
        />
      </MemoryRouter>,
    );

    expect(screen.getByText('Experiência compatível')).toHaveAttribute(
      'title',
      'Compatibilidade baseada nas informações declaradas pelo profissional',
    );
  });
});
