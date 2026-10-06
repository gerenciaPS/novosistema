import { PerfilProfissionalSchema } from '@quero-cuidar/shared';
import { describe, expect, it } from 'vitest';

import type { ProfissionalFormValues } from './PerfilProfissionalFields';
import {
  buildProfessionalInput,
  professionalProfileToFormValues,
  profissionalDefaults,
} from './profissional-form';

const values: ProfissionalFormValues = {
  ...profissionalDefaults,
  nomeCompleto: 'Marina Oliveira Santos',
  cpf: '529.982.247-25',
  rg: 'MG1234567',
  dataNascimento: '1990-04-12',
  telefone: '(31) 99999-9999',
  cep: '30110-000',
  logradouro: 'Rua dos Cuidados',
  numero: '120',
  bairro: 'Centro',
  cidade: 'Belo Horizonte',
  uf: 'MG',
  formacao: 'Curso profissional de cuidado de idosos',
  experienciaProfissional:
    'Atuacao em cuidado domiciliar, apoio nas atividades diarias e comunicacao com familiares.',
  locaisTrabalho: 'Residencia particular, Casa de repouso',
  casosClinicos: 'Demencia, Mobilidade reduzida',
  referencia1Nome: 'Ana Souza',
  referencia1Vinculo: 'Supervisora',
  referencia1Telefone: '(31) 98888-7777',
  bio: 'Profissional dedicada ao cuidado humanizado, com experiencia em acompanhamento diario e apoio integral as familias.',
  modoTrabalho:
    'Organizo a rotina em conjunto com a familia, registro as atividades e mantenho comunicacao clara.',
  valorHora: '45',
  dias: ['segunda', 'quarta'],
  experienciaAnos: '5',
  cursos: 'Primeiros socorros, Cuidados paliativos',
};

describe('formulario profissional', () => {
  it('monta qualificacoes e disponibilidade do cuidador', () => {
    const result = buildProfessionalInput('cuidador', values);

    expect(result.success).toBe(true);
    if (!result.success || result.data.tipo !== 'cuidador') return;

    expect(result.data.cursos).toEqual(['Primeiros socorros', 'Cuidados paliativos']);
    expect(result.data.disponibilidade).toHaveLength(2);
    expect(result.data.experienciaAnos).toBe(5);
  });

  it('fixa o conselho COREN para tecnico de enfermagem', () => {
    const result = buildProfessionalInput('tecnico', {
      ...values,
      registroProfissional: '123456-TE',
      ufConselho: 'mg',
      categoriaRegistro: 'Tecnico de enfermagem',
      situacaoRegistro: 'ativo',
    });

    expect(result.success).toBe(true);
    if (!result.success || result.data.tipo !== 'tecnico') return;

    expect(result.data).toMatchObject({ conselho: 'COREN', ufConselho: 'MG' });
  });

  it('recusa o envio sem um periodo disponivel', () => {
    expect(buildProfessionalInput('cuidador', { ...values, dias: [] }).success).toBe(false);
  });

  it('monta assistente sem campos de plantao', () => {
    const result = buildProfessionalInput('assistente', {
      ...values,
      profissaoAssistente: 'psicologo',
      especialidade: 'Psicologia do envelhecimento',
      conselho: 'CRP',
      registroProfissional: '123456',
      ufConselho: 'MG',
      categoriaRegistro: 'Psicologo',
      situacaoRegistro: 'ativo',
      dias: [],
      valorHora: '',
    });

    expect(result.success).toBe(true);
    if (!result.success || result.data.tipo !== 'assistente') return;
    expect(result.data.categoriaAtuacao).toBe('assistente');
    expect('disponibilidade' in result.data).toBe(false);
  });
  it.each(['cuidador', 'tecnico', 'enfermeiro', 'assistente'] as const)(
    'preserva os dados de %s ao reabrir e salvar o formulario',
    (tipo) => {
      const input = buildProfessionalInput(tipo, {
        ...values,
        profissaoAssistente: 'psicologo',
        especialidade: 'Psicologia do envelhecimento',
        conselho: 'CRP',
        registroProfissional: '123456',
        ufConselho: 'MG',
        categoriaRegistro: 'Profissional',
        especializacoes: 'Gerontologia, Cuidados paliativos',
        referencia2Nome: 'Maria Souza',
        referencia2Vinculo: 'Familiar',
        referencia2Telefone: '(31) 97777-6666',
        referencia2Email: 'referencia@example.test',
      });
      if (!input.success) throw input.error;
      const profile = PerfilProfissionalSchema.parse({
        ...input.data,
        id: 'd318cb27-960d-4da8-9f92-898ae6e44e6b',
        usuarioId: 'd7d7308f-29b6-4c7a-8f76-60f63f17dc71',
        email: 'profissional@example.test',
        fotoUrl: null,
        videoApresentacaoUrl: null,
        perfilCompleto: true,
        participaPlantoes: tipo !== 'assistente',
        documentosEnviados: [],
        documentos: [],
        pendencias: [],
      });
      const restored = professionalProfileToFormValues(profile);
      expect(buildProfessionalInput(tipo, restored)).toEqual(input);
    },
  );
});
