import { describe, expect, it } from 'vitest';

import {
  CriarMedicaoPacienteBodySchema,
  CriarPacienteBodySchema,
  PacienteSchema,
  SolicitarTransferenciaPacienteBodySchema,
  SolicitarFotoPacienteBodySchema,
  calcularImc,
  sugerirTipoProntuario,
} from './paciente';

const pacienteValido = {
  nomeCompleto: 'Maria de Souza',
  cpf: '529.982.247-25',
  rg: 'MG1234567',
  dataNascimento: '1940-05-10',
  sexo: 'feminino',
  cep: '01001-000',
  logradouro: 'Praca da Se',
  numero: '1',
  complemento: '',
  bairro: 'Se',
  cidade: 'Sao Paulo',
  uf: 'sp',
  motivoCuidado: 'Necessita de companhia durante o dia.',
  diagnostico: '',
  peso: '70',
  altura: '1.65',
  planoSaude: '',
  medicoAssistente: '',
  alergias: '',
  medicamentosUso: '',
  responsavelNome: 'Ana de Souza',
  responsavelParentesco: 'Filha',
  contatoEmergencia1Nome: 'Ana de Souza',
  contatoEmergencia1Telefone: '(11) 99999-9999',
  contatoEmergencia2Nome: '',
  contatoEmergencia2Telefone: '',
};

describe('schema de cliente assistido', () => {
  it('valida o destino e a justificativa da transferencia', () => {
    expect(
      SolicitarTransferenciaPacienteBodySchema.parse({
        emailDestino: 'destino@example.com',
        motivo: 'Mudanca consentida da responsabilidade familiar.',
      }),
    ).toMatchObject({ emailDestino: 'destino@example.com' });
  });
  it('normaliza os dados principais do cadastro', () => {
    const result = CriarPacienteBodySchema.parse(pacienteValido);

    expect(result).toMatchObject({
      cpf: '52998224725',
      cep: '01001000',
      uf: 'SP',
      peso: 70,
      altura: 1.65,
      contatoEmergencia1Telefone: '11999999999',
    });
  });

  it('usa a sugestao automatica quando o formulario envia o tipo em branco', () => {
    const result = CriarPacienteBodySchema.parse({
      ...pacienteValido,
      tipoProntuario: '',
    });

    expect(result.tipoProntuario).toBeUndefined();
  });

  it('exige nome e telefone juntos no segundo contato', () => {
    const result = CriarPacienteBodySchema.safeParse({
      ...pacienteValido,
      contatoEmergencia2Nome: 'Carlos de Souza',
    });

    expect(result.success).toBe(false);
  });

  it('calcula o IMC com duas casas decimais', () => {
    expect(calcularImc(70, 1.65)).toBe(25.71);
    expect(calcularImc()).toBeNull();
  });

  it('sugere o prontuario conforme a complexidade do cuidado', () => {
    expect(sugerirTipoProntuario({ motivoCuidado: 'Usa sonda e oxigenio' })).toBe('tipo3');
    expect(sugerirTipoProntuario({ motivoCuidado: 'Apoio de higiene por Alzheimer' })).toBe(
      'tipo2',
    );
    expect(sugerirTipoProntuario({ motivoCuidado: 'Companhia durante a tarde' })).toBe('tipo1');
  });

  it('aceita os timestamps com fuso horario retornados pelo Supabase', () => {
    const form = CriarPacienteBodySchema.parse(pacienteValido);
    const result = PacienteSchema.safeParse({
      ...form,
      id: 'd4858cf2-9620-43dd-b7d8-e5b572d353f0',
      familiaId: 'd7d7308f-29b6-4c7a-8f76-60f63f17dc71',
      latitude: -23.55052,
      longitude: -46.63331,
      imc: 25.71,
      tipoProntuario: 'tipo1',
      fotoUrl: null,
      criadoEm: '2026-07-15T20:20:00+00:00',
      atualizadoEm: '2026-07-15T20:20:00+00:00',
    });

    expect(result.success).toBe(true);
  });

  it('aceita somente fotos seguras de ate 5 MB', () => {
    expect(
      SolicitarFotoPacienteBodySchema.parse({ mimeType: 'image/webp', tamanhoBytes: 1024 }),
    ).toEqual({ mimeType: 'image/webp', tamanhoBytes: 1024 });
    expect(
      SolicitarFotoPacienteBodySchema.safeParse({
        mimeType: 'image/svg+xml',
        tamanhoBytes: 1024,
      }).success,
    ).toBe(false);
    expect(
      SolicitarFotoPacienteBodySchema.safeParse({
        mimeType: 'image/png',
        tamanhoBytes: 5 * 1024 * 1024 + 1,
      }).success,
    ).toBe(false);
  });

  it('aceita medicao com peso, altura ou ambos', () => {
    expect(CriarMedicaoPacienteBodySchema.parse({ medidaEm: '2026-07-27', peso: '69.5' })).toEqual({
      medidaEm: '2026-07-27',
      peso: 69.5,
      observacoes: '',
    });
    expect(
      CriarMedicaoPacienteBodySchema.safeParse({ medidaEm: '2026-07-27', altura: 1.64 }).success,
    ).toBe(true);
  });

  it('recusa medicao vazia e data inexistente', () => {
    expect(CriarMedicaoPacienteBodySchema.safeParse({ medidaEm: '2026-07-27' }).success).toBe(
      false,
    );
    expect(
      CriarMedicaoPacienteBodySchema.safeParse({ medidaEm: '2026-02-31', peso: 70 }).success,
    ).toBe(false);
  });
});
