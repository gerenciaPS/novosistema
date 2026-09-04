import { beforeEach, describe, expect, it, vi } from 'vitest';

const supabaseMocks = vi.hoisted(() => ({
  from: vi.fn(),
  rpc: vi.fn(),
}));

vi.mock('../../../config/supabase', () => ({
  supabaseAdmin: supabaseMocks,
}));

import {
  ReputacaoWorker,
  atribuirSelo,
  calcularReputacao,
  pontuarTempoResposta,
} from '../reputacao-worker';

describe('regras de reputacao', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('mantem o score entre zero e cinco e pondera os quatro indicadores', () => {
    const reputacao = calcularReputacao({
      notas: [4, 5, 4.5],
      totalFinalizados: 20,
      totalCancelamentosProfissional: 1,
      temposRespostaMin: [10, 20],
    });
    expect(reputacao.score).toBeGreaterThanOrEqual(0);
    expect(reputacao.score).toBeLessThanOrEqual(5);
    expect(reputacao.mediaNotas).toBe(4.5);
    expect(reputacao.taxaConclusao).toBeCloseTo(20 / 21, 4);
  });

  it('reduz a pontuacao de resposta progressivamente ate vinte e quatro horas', () => {
    expect(pontuarTempoResposta(10)).toBe(5);
    expect(pontuarTempoResposta(24 * 60)).toBe(0);
    expect(pontuarTempoResposta(null)).toBe(0);
  });

  it('atribui o maior selo cujos criterios completos foram atingidos', () => {
    expect(
      atribuirSelo({
        score: 4.9,
        mediaNotas: 4.9,
        totalAvaliacoes: 50,
        totalPlantoes: 100,
        taxaConclusao: 0.96,
        tempoMedioRespostaMin: 10,
        consistencia: 4.9,
        totalCancelamentos: 1,
      }),
    ).toBe('ouro');
    expect(
      atribuirSelo({
        score: 4.9,
        mediaNotas: 4.9,
        totalAvaliacoes: 9,
        totalPlantoes: 100,
        taxaConclusao: 1,
        tempoMedioRespostaMin: 10,
        consistencia: 5,
        totalCancelamentos: 0,
      }),
    ).toBeNull();
  });

  it('usa a funcao autoritativa do banco na reconciliacao periodica', async () => {
    const returns = vi.fn().mockResolvedValue({
      data: [{ usuario_id: '11111111-1111-4111-8111-111111111111' }],
      error: null,
    });
    const select = vi.fn(() => ({ returns }));
    supabaseMocks.from.mockReturnValue({ select });
    supabaseMocks.rpc.mockResolvedValue({ error: null });

    await new ReputacaoWorker().processar();

    expect(supabaseMocks.from).toHaveBeenCalledWith('perfis_profissional');
    expect(supabaseMocks.rpc).toHaveBeenCalledWith('recalcular_reputacao_profissional', {
      p_profissional_id: '11111111-1111-4111-8111-111111111111',
    });
  });
});
