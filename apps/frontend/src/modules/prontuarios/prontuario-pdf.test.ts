import type { ProntuarioCompleto } from '@quero-cuidar/shared';
import { describe, expect, it } from 'vitest';

import {
  gerarProntuarioPdf,
  montarSecoesProntuarioPdf,
  nomeArquivoProntuarioPdf,
} from './prontuario-pdf';

const prontuario: ProntuarioCompleto = {
  id: 'd832f40c-b35b-4bc4-bc94-d02182d20d2e',
  plantaoId: 'd4858cf2-9620-43dd-b7d8-e5b572d353f0',
  pacienteId: 'c5f8e78f-8942-48ec-9f12-b5ca4dd71f95',
  profissionalId: '1a793924-4718-490f-a64f-d76527c81c8b',
  tipo: 'tipo2',
  status: 'finalizado',
  plantaoStatus: 'finalizado',
  variacaoPediatrica: false,
  completo: true,
  descricaoCuidado: 'Acompanhamento durante todo o plantão, com boa aceitação alimentar.',
  intercorrencias: '',
  tarefasExecutadas: true,
  dados: {
    estadoGeralInicial: 'Estável e comunicativa.',
    mobilidade: 'Com apoio de bengala.',
    higiene: ['banho assistido', 'higiene oral'],
    conforto: ['mudança de decúbito'],
    integridadePele: 'Íntegra.',
    alimentacaoHidratacao: ['almoço completo', '1,5 L de água'],
    medicacoes: [{ medicamento: 'Losartana', dose: '50 mg', horario: '08:00', via: 'oral' }],
    eliminacoes: ['diurese presente'],
    sinaisVitais: {
      paSistolica: 120,
      paDiastolica: 80,
      fc: 72,
      fr: 18,
      temperatura: 36.5,
      saturacaoO2: 98,
      glicemia: 104,
    },
    sono: 'Repouso após o almoço.',
    orientacoesProximoPlantao: 'Manter oferta de água.',
  },
  pediatrico: null,
  template: {
    nome: 'Rotina domiciliar',
    orientacoesProfissional: 'Priorizar hidratação.',
    atividadesSugeridas: ['Oferecer água'],
    camposAdicionais: [
      {
        id: '04c73f42-3600-4a66-8854-5514c49ece0c',
        rotulo: 'Aceitação alimentar',
        obrigatorio: true,
      },
    ],
    capturadoEm: '2026-07-27T09:59:00.000Z',
  },
  respostasTemplate: {
    '04c73f42-3600-4a66-8854-5514c49ece0c': 'Aceitou toda a refeição.',
  },
  pacienteNome: 'Maria da Conceição',
  profissionalNome: 'Ana Cuidadora',
  criadoEm: '2026-07-27T10:00:00.000Z',
  atualizadoEm: '2026-07-27T22:00:00.000Z',
  assinadoEm: '2026-07-27T22:00:00.000Z',
  finalizadoEm: '2026-07-27T22:00:00.000Z',
};

describe('prontuario-pdf', () => {
  it('organiza identificação, conteúdo clínico, medicações e sinais vitais', () => {
    const secoes = montarSecoesProntuarioPdf(prontuario);

    expect(secoes.map((secao) => secao.titulo)).toEqual([
      'Identificação',
      'Registro e assinatura',
      'Resumo do cuidado',
      'Atividades de vida diária',
      'Medicações administradas',
      'Sinais vitais',
      'Template familiar - Rotina domiciliar',
    ]);
    expect(secoes[4]?.campos[0]).toEqual(
      expect.objectContaining({ valor: 'Losartana - 50 mg - 08:00 - via oral' }),
    );
    expect(secoes[5]?.campos[0]).toEqual(expect.objectContaining({ valor: '120/80 mmHg' }));
    expect(secoes[6]?.campos[2]).toEqual(
      expect.objectContaining({
        rotulo: 'Aceitação alimentar (obrigatório)',
        valor: 'Aceitou toda a refeição.',
      }),
    );
    expect(nomeArquivoProntuarioPdf(prontuario)).toBe(
      'prontuario-maria-da-conceicao-2026-07-27.pdf',
    );
  });

  it('gera um PDF A4 válido com paginação para conteúdo extenso', async () => {
    const bytes = await gerarProntuarioPdf({
      ...prontuario,
      descricaoCuidado: 'Cuidado contínuo e observação clínica. '.repeat(220),
    });
    const content = new TextDecoder().decode(bytes);

    expect(content.slice(0, 4)).toBe('%PDF');
    expect(bytes.byteLength).toBeGreaterThan(5_000);
    expect(content.match(/\/Type \/Page\b/g)?.length).toBeGreaterThan(1);
  });
});
