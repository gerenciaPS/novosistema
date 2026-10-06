import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';

import type { PerfilProfissional } from '@quero-cuidar/shared';

import { ProfessionalMediaFlow } from './ProfessionalMediaFlow';

const perfil: PerfilProfissional = {
  id: '8d599c73-fd8f-4d30-b410-f70ca02e3032',
  usuarioId: 'd7d7308f-29b6-4c7a-8f76-60f63f17dc71',
  email: 'marina@example.com',
  tipo: 'cuidador',
  categoriaAtuacao: 'plantao',
  profissao: 'cuidador',
  nomeCompleto: 'Marina Oliveira Santos',
  cpf: '52998224725',
  rg: 'MG1234567',
  dataNascimento: '1990-04-12',
  telefone: '31999999999',
  cep: '30110000',
  logradouro: 'Rua dos Cuidados',
  numero: '120',
  complemento: '',
  bairro: 'Centro',
  cidade: 'Belo Horizonte',
  uf: 'MG',
  formacao: 'Curso profissional de cuidado de idosos',
  experienciaAnos: 5,
  experienciaProfissional:
    'Atuacao em cuidado domiciliar, apoio nas atividades diarias e comunicacao com familiares.',
  locaisTrabalho: ['Residencia particular'],
  casosClinicos: ['Demencia'],
  cursos: [],
  referenciasProfissionais: [
    {
      nome: 'Ana Souza',
      vinculo: 'Supervisora',
      telefone: '31988887777',
      email: '',
    },
  ],
  bio: 'Profissional dedicada ao cuidado humanizado, com experiencia em acompanhamento diario e apoio integral as familias.',
  modoTrabalho:
    'Organizo a rotina em conjunto com a familia, registro as atividades e mantenho comunicacao clara.',
  valorHora: 45,
  raioAtuacaoKm: 30,
  disponibilidade: [{ dia: 'segunda', inicio: '08:00', fim: '18:00' }],
  fotoUrl: null,
  videoApresentacaoUrl: null,
  perfilCompleto: false,
  participaPlantoes: true,
  documentosEnviados: [],
  documentos: [],
  pendencias: [
    'foto_ao_vivo',
    'video_apresentacao',
    'identificacao_frente',
    'identificacao_verso',
    'comprovante_endereco',
  ],
};

describe('ProfessionalMediaFlow', () => {
  function renderFlow(profile: PerfilProfissional) {
    render(
      <MemoryRouter>
        <QueryClientProvider client={new QueryClient()}>
          <ProfessionalMediaFlow perfil={profile} />
        </QueryClientProvider>
      </MemoryRouter>,
    );
  }

  it('mostra todas as verificacoes obrigatorias do cuidador', () => {
    renderFlow(perfil);

    expect(screen.getByText(/5 pendência\(s\) para liberar o perfil/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ativar camera' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Iniciar gravacao' })).toBeInTheDocument();
    expect(screen.getByText('RG ou CNH - frente')).toBeInTheDocument();
    expect(screen.queryByText('Registro do conselho profissional')).toBeNull();
    expect(screen.getByRole('link', { name: 'Continuar cadastro' })).toBeInTheDocument();
  });

  it('mostra acao para finalizar quando o perfil esta completo', () => {
    renderFlow({ ...perfil, perfilCompleto: true, pendencias: [] });

    expect(
      screen.getByText('Todos os documentos obrigatórios foram aprovados.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Finalizar cadastro' })).toHaveAttribute(
      'href',
      '/painel',
    );
  });
});
