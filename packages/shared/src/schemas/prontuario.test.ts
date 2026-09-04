import { describe, expect, it } from 'vitest';

import {
  AtualizarProntuarioCompletoBodySchema,
  ProntuarioCompletoSchema,
  SalvarTemplateProntuarioBodySchema,
  SolicitarAnexoProntuarioBodySchema,
} from './prontuario';

const base = {
  descricaoCuidado: 'Acompanhamento realizado durante todo o plantao.',
  intercorrencias: '',
  tarefasExecutadas: true,
};

describe('schemas de prontuario completo', () => {
  it('valida atividades e campos adicionais do template familiar', () => {
    const template = SalvarTemplateProntuarioBodySchema.parse({
      nome: 'Rotina domiciliar',
      orientacoesProfissional: 'Priorizar hidratacao.',
      atividadesSugeridas: ['Oferecer agua'],
      camposAdicionais: [
        {
          id: '04c73f42-3600-4a66-8854-5514c49ece0c',
          rotulo: 'Aceitacao alimentar',
          obrigatorio: true,
        },
      ],
    });
    expect(template.camposAdicionais[0]?.obrigatorio).toBe(true);
  });

  it('normaliza listas e valores opcionais do tipo 1', () => {
    const value = AtualizarProntuarioCompletoBodySchema.parse({
      ...base,
      tipo: 'tipo1',
      dados: { estadoGeral: 'Paciente estavel e comunicativo.' },
    });

    expect(value.tipo).toBe('tipo1');
    if (value.tipo !== 'tipo1') throw new Error('Tipo inesperado');
    expect(value.dados.segurancaAmbiente).toEqual([]);
    expect(value.dados.confirmacaoTecnica).toBe(false);
  });

  it('preserva os campos estruturados do tipo 3 na resposta', () => {
    const response = ProntuarioCompletoSchema.parse({
      id: '79728ca1-5338-4554-a6c1-feefb59981d3',
      plantaoId: 'd4858cf2-9620-43dd-b7d8-e5b572d353f0',
      pacienteId: '690a5dde-a2b4-4cdd-af2e-7e0cd4e4a816',
      profissionalId: '5d6751cb-0c2f-4de4-a08d-8329d4743813',
      tipo: 'tipo3',
      status: 'rascunho',
      plantaoStatus: 'em_andamento',
      variacaoPediatrica: false,
      completo: false,
      ...base,
      dados: {
        estadoClinico: 'Paciente em observacao.',
        condutaClinica: 'Monitorar.',
        sinaisVitais: {},
      },
      pediatrico: null,
      pacienteNome: 'Maria',
      profissionalNome: 'Marina',
      criadoEm: '2026-07-21T15:00:00.000Z',
      atualizadoEm: '2026-07-21T15:00:00.000Z',
      assinadoEm: null,
      finalizadoEm: null,
    });

    expect(response.tipo).toBe('tipo3');
    if (response.tipo !== 'tipo3') throw new Error('Tipo inesperado');
    expect(response.dados.condutaClinica).toBe('Monitorar.');
  });

  it('aceita somente anexos clinicos seguros de ate 5 MB', () => {
    expect(
      SolicitarAnexoProntuarioBodySchema.parse({
        categoria: 'foto_clinica',
        nomeOriginal: 'pele-braco.jpg',
        mimeType: 'image/jpeg',
        tamanhoBytes: 1024,
      }),
    ).toMatchObject({ descricao: '', mimeType: 'image/jpeg' });
    expect(
      SolicitarAnexoProntuarioBodySchema.safeParse({
        categoria: 'documento',
        nomeOriginal: '../prontuario.svg',
        mimeType: 'image/svg+xml',
        tamanhoBytes: 1024,
      }).success,
    ).toBe(false);
    expect(
      SolicitarAnexoProntuarioBodySchema.safeParse({
        categoria: 'documento',
        nomeOriginal: 'laudo.pdf',
        mimeType: 'application/pdf',
        tamanhoBytes: 5 * 1024 * 1024 + 1,
      }).success,
    ).toBe(false);
  });
});
