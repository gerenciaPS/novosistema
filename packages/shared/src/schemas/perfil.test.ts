import { describe, expect, it } from 'vitest';

import { CpfSchema, cpfValido } from './perfil';
import { SalvarPerfilProfissionalBodySchema } from './perfil-profissional';
import { SolicitarUploadPerfilBodySchema } from './perfil-midias';

describe('CPF', () => {
  it('aceita e normaliza um CPF valido', () => {
    expect(CpfSchema.parse('529.982.247-25')).toBe('52998224725');
  });

  it('recusa digitos repetidos e digito verificador incorreto', () => {
    expect(cpfValido('111.111.111-11')).toBe(false);
    expect(cpfValido('529.982.247-24')).toBe(false);
  });
});

const profissionalBase = {
  nomeCompleto: 'Marina Oliveira Santos',
  cpf: '529.982.247-25',
  rg: 'MG1234567',
  dataNascimento: '1990-04-12',
  telefone: '(31) 99999-9999',
  cep: '30110-000',
  logradouro: 'Rua dos Cuidados',
  numero: '120',
  complemento: '',
  bairro: 'Centro',
  cidade: 'Belo Horizonte',
  uf: 'mg',
  formacao: 'Curso profissional de cuidado de idosos',
  experienciaAnos: '5',
  experienciaProfissional:
    'Atuacao em cuidado domiciliar, apoio nas atividades diarias e comunicacao com familiares.',
  locaisTrabalho: ['Residencia particular'],
  casosClinicos: ['Demencia', 'Mobilidade reduzida'],
  cursos: ['Primeiros socorros'],
  referenciasProfissionais: [
    {
      nome: 'Ana Souza',
      vinculo: 'Supervisora',
      telefone: '(31) 98888-7777',
      email: '',
    },
  ],
  bio: 'Profissional dedicada ao cuidado humanizado, com experiencia em acompanhamento diario e apoio integral as familias.',
  modoTrabalho:
    'Organizo a rotina em conjunto com a familia, registro as atividades e mantenho comunicacao clara.',
  valorHora: '45',
  valorPlantao: '',
  raioAtuacaoKm: '30',
  disponibilidade: [{ dia: 'segunda' as const, inicio: '08:00', fim: '18:00' }],
};

describe('perfil profissional', () => {
  it('normaliza os dados de um cuidador', () => {
    const result = SalvarPerfilProfissionalBodySchema.parse({
      ...profissionalBase,
      tipo: 'cuidador',
      categoriaAtuacao: 'plantao',
      profissao: 'cuidador',
    });

    expect(result).toMatchObject({
      cpf: '52998224725',
      telefone: '31999999999',
      uf: 'MG',
      valorHora: 45,
      experienciaAnos: 5,
    });
  });

  it('exige registro no COREN para tecnico de enfermagem', () => {
    const result = SalvarPerfilProfissionalBodySchema.safeParse({
      ...profissionalBase,
      tipo: 'tecnico',
      categoriaAtuacao: 'plantao',
      profissao: 'tecnico_enfermagem',
      registroProfissional: '',
      conselho: 'COREN',
      ufConselho: 'MG',
      categoriaRegistro: 'Tecnico de enfermagem',
      situacaoRegistro: 'ativo',
      validadeRegistro: '',
    });

    expect(result.success).toBe(false);
  });

  it('exige valor e ao menos um periodo de disponibilidade', () => {
    const result = SalvarPerfilProfissionalBodySchema.safeParse({
      ...profissionalBase,
      tipo: 'cuidador',
      categoriaAtuacao: 'plantao',
      profissao: 'cuidador',
      valorHora: '',
      disponibilidade: [],
    });

    expect(result.success).toBe(false);
  });

  it('nao exige disponibilidade de profissional assistente e valida o conselho aplicavel', () => {
    const result = SalvarPerfilProfissionalBodySchema.safeParse({
      ...profissionalBase,
      tipo: 'assistente',
      categoriaAtuacao: 'assistente',
      profissaoAssistente: 'psicologo',
      outraProfissao: '',
      especialidade: 'Psicologia do envelhecimento',
      conselho: 'CRP',
      registroProfissional: '123456',
      ufConselho: 'MG',
      categoriaRegistro: 'Psicologo',
      situacaoRegistro: 'ativo',
      validadeRegistro: '',
      valorHora: undefined,
      valorPlantao: undefined,
      raioAtuacaoKm: undefined,
      disponibilidade: undefined,
    });

    expect(result.success).toBe(true);
  });
});

describe('midias profissionais', () => {
  it('aceita foto dentro do limite e video entre 1 e 3 minutos', () => {
    expect(
      SolicitarUploadPerfilBodySchema.parse({
        tipo: 'foto_ao_vivo',
        mimeType: 'image/jpeg',
        tamanhoBytes: 500_000,
      }).tipo,
    ).toBe('foto_ao_vivo');
    expect(
      SolicitarUploadPerfilBodySchema.safeParse({
        tipo: 'video_apresentacao',
        mimeType: 'video/webm',
        tamanhoBytes: 2_000_000,
        duracaoSegundos: 59,
      }).success,
    ).toBe(false);
  });

  it('recusa documento acima de 10 MB', () => {
    expect(
      SolicitarUploadPerfilBodySchema.safeParse({
        tipo: 'documento',
        tipoDocumento: 'identificacao_frente',
        mimeType: 'application/pdf',
        tamanhoBytes: 11 * 1024 * 1024,
      }).success,
    ).toBe(false);
  });
});
