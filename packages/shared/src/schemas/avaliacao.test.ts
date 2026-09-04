import { describe, expect, it } from 'vitest';

import {
  CriarAvaliacaoBodySchema,
  ReputacaoProfissionalSchema,
  ResponderAvaliacaoBodySchema,
} from './avaliacao';

describe('contratos de avaliacao', () => {
  it('aceita nota com uma casa decimal e limita comentarios', () => {
    expect(CriarAvaliacaoBodySchema.parse({ nota: 4.5 })).toEqual({ nota: 4.5 });
    expect(() => CriarAvaliacaoBodySchema.parse({ nota: 4.55 })).toThrow();
    expect(() =>
      CriarAvaliacaoBodySchema.parse({ nota: 5, comentarioPublico: 'x'.repeat(1001) }),
    ).toThrow();
  });

  it('rejeita reputacao fora dos limites objetivos', () => {
    expect(() =>
      ReputacaoProfissionalSchema.parse({
        profissionalId: crypto.randomUUID(),
        score: 5.1,
        selo: 'ouro',
        mediaNotas: 5,
        totalAvaliacoes: 50,
        totalPlantoes: 100,
        taxaConclusao: 1,
        tempoMedioRespostaMin: 10,
        consistencia: 5,
        totalCancelamentos: 0,
        atualizadoEm: null,
      }),
    ).toThrow();
  });

  it('exige resposta publica objetiva dentro do limite', () => {
    expect(ResponderAvaliacaoBodySchema.parse({ resposta: 'Obrigado pelo retorno.' })).toEqual({
      resposta: 'Obrigado pelo retorno.',
    });
    expect(() => ResponderAvaliacaoBodySchema.parse({ resposta: ' ' })).toThrow();
  });
});
