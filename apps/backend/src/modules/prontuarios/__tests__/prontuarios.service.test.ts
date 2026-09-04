import { describe, expect, it } from 'vitest';

import type { AtualizarProntuarioCompletoBody } from '@quero-cuidar/shared';
import { camposTemplateEstaoCompletos, prontuarioEstaCompleto } from '../prontuarios.service';

const common = {
  descricaoCuidado: 'Cuidado realizado e registrado adequadamente.',
  intercorrencias: '',
  tarefasExecutadas: true,
};

describe('completude do prontuario', () => {
  it('exige resposta para cada campo obrigatorio do snapshot familiar', () => {
    const campoId = '04c73f42-3600-4a66-8854-5514c49ece0c';
    const snapshot = {
      camposAdicionais: [{ id: campoId, rotulo: 'Aceitacao alimentar', obrigatorio: true }],
    };
    expect(camposTemplateEstaoCompletos(snapshot, {})).toBe(false);
    expect(camposTemplateEstaoCompletos(snapshot, { [campoId]: 'Aceitou toda a refeicao.' })).toBe(
      true,
    );
  });

  it('libera o tipo 1 somente com confirmacao tecnica', () => {
    const input: AtualizarProntuarioCompletoBody = {
      ...common,
      tipo: 'tipo1',
      dados: {
        estadoGeral: 'Paciente estavel e orientado.',
        nivelConsciencia: 'Alerta',
        humor: 'Tranquilo',
        segurancaAmbiente: [],
        riscoQueda: 'Baixo',
        avds: [],
        atividadesRealizadas: 'Caminhada assistida.',
        confirmacaoTecnica: true,
      },
    };
    expect(prontuarioEstaCompleto(input, false)).toBe(true);
    expect(
      prontuarioEstaCompleto(
        { ...input, dados: { ...input.dados, confirmacaoTecnica: false } },
        false,
      ),
    ).toBe(false);
  });

  it('exige todos os sinais vitais no tipo 3', () => {
    const input: AtualizarProntuarioCompletoBody = {
      ...common,
      tipo: 'tipo3',
      dados: {
        estadoClinico: 'Paciente estavel sob monitorizacao.',
        suporteVital: [],
        dispositivos: [],
        procedimentos: [],
        sinaisVitais: {
          paSistolica: 120,
          paDiastolica: 80,
          fc: 70,
          fr: 16,
          temperatura: 36.5,
          saturacaoO2: 98,
          glicemia: 100,
        },
        nutricao: '',
        eliminacoes: [],
        integridadePele: '',
        intercorrenciasCriticas: '',
        condutaClinica: 'Manter monitorizacao.',
        comunicacaoMedico: '',
      },
    };
    expect(prontuarioEstaCompleto(input, false)).toBe(true);
    expect(
      prontuarioEstaCompleto(
        {
          ...input,
          dados: { ...input.dados, sinaisVitais: { ...input.dados.sinaisVitais, fc: null } },
        },
        false,
      ),
    ).toBe(false);
  });

  it('exige orientacao ao responsavel na variacao pediatrica', () => {
    const input: AtualizarProntuarioCompletoBody = {
      ...common,
      tipo: 'tipo2',
      dados: {
        estadoGeralInicial: 'Crianca ativa e responsiva.',
        mobilidade: 'Livre',
        higiene: [],
        conforto: [],
        integridadePele: 'Integra',
        alimentacaoHidratacao: [],
        medicacoes: [],
        eliminacoes: [],
        sinaisVitais: {
          paSistolica: null,
          paDiastolica: null,
          fc: null,
          fr: null,
          temperatura: null,
          saturacaoO2: null,
          glicemia: null,
        },
        sono: '',
        orientacoesProximoPlantao: '',
      },
    };
    expect(prontuarioEstaCompleto(input, true)).toBe(false);
  });
});
