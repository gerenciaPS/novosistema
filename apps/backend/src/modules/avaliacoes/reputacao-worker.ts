import type { SeloPresenca } from '@quero-cuidar/shared';

import { env } from '../../config/env';
import { logger } from '../../config/logger';
import { supabaseAdmin } from '../../config/supabase';

export interface IndicadoresReputacao {
  notas: number[];
  totalFinalizados: number;
  totalCancelamentosProfissional: number;
  temposRespostaMin: number[];
}

function arredondar(valor: number) {
  return Math.round((valor + Number.EPSILON) * 100) / 100;
}

export function pontuarTempoResposta(tempoMin: number | null) {
  if (tempoMin === null) return 0;
  if (tempoMin <= 15) return 5;
  if (tempoMin >= 24 * 60) return 0;
  return arredondar(5 * (1 - (tempoMin - 15) / (24 * 60 - 15)));
}

export function calcularReputacao(indicadores: IndicadoresReputacao) {
  const totalAvaliacoes = indicadores.notas.length;
  const mediaNotas = totalAvaliacoes
    ? indicadores.notas.reduce((total, nota) => total + nota, 0) / totalAvaliacoes
    : 0;
  const variancia = totalAvaliacoes
    ? indicadores.notas.reduce((total, nota) => total + (nota - mediaNotas) ** 2, 0) /
      totalAvaliacoes
    : 25;
  const consistencia = totalAvaliacoes ? Math.max(0, 5 - Math.sqrt(variancia)) : 0;
  const tentativas = indicadores.totalFinalizados + indicadores.totalCancelamentosProfissional;
  const taxaConclusao = tentativas ? indicadores.totalFinalizados / tentativas : 0;
  const tempoMedioRespostaMin = indicadores.temposRespostaMin.length
    ? Math.round(
        indicadores.temposRespostaMin.reduce((total, tempo) => total + tempo, 0) /
          indicadores.temposRespostaMin.length,
      )
    : null;
  const score =
    0.6 * mediaNotas +
    0.2 * (taxaConclusao * 5) +
    0.1 * pontuarTempoResposta(tempoMedioRespostaMin) +
    0.1 * consistencia;
  return {
    score: arredondar(Math.min(5, Math.max(0, score))),
    mediaNotas: arredondar(mediaNotas),
    totalAvaliacoes,
    totalPlantoes: indicadores.totalFinalizados,
    taxaConclusao: Math.round(taxaConclusao * 10_000) / 10_000,
    tempoMedioRespostaMin,
    consistencia: arredondar(consistencia),
    totalCancelamentos: indicadores.totalCancelamentosProfissional,
  };
}

type ReputacaoCalculada = ReturnType<typeof calcularReputacao>;

export function atribuirSelo(reputacao: ReputacaoCalculada): SeloPresenca | null {
  const atende = (
    score: number,
    avaliacoes: number,
    plantoes: number,
    conclusao: number,
    cancelamentos: number,
  ) =>
    reputacao.score >= score &&
    reputacao.totalAvaliacoes >= avaliacoes &&
    reputacao.totalPlantoes >= plantoes &&
    reputacao.taxaConclusao >= conclusao &&
    reputacao.totalCancelamentos <= cancelamentos;
  if (atende(4.8, 50, 100, 0.95, 1)) return 'ouro';
  if (atende(4.5, 30, 50, 0.9, 2)) return 'prata';
  if (atende(4, 10, 20, 0.85, 3)) return 'bronze';
  return null;
}

export class ReputacaoWorker {
  private running = false;
  private timer: NodeJS.Timeout | null = null;

  start() {
    if (this.timer) return;
    void this.processar();
    this.timer = setInterval(() => void this.processar(), 6 * 60 * 60_000);
    this.timer.unref();
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  async processar() {
    if (this.running) return;
    this.running = true;
    try {
      const { data: perfis, error } = await supabaseAdmin
        .from('perfis_profissional')
        .select('usuario_id')
        .returns<Array<{ usuario_id: string }>>();
      if (error) throw error;
      for (const perfil of perfis ?? []) await this.recalcular(perfil.usuario_id);
    } catch (error) {
      logger.error(
        { error: error instanceof Error ? error.message : 'erro desconhecido' },
        'Falha ao recalcular reputacoes',
      );
    } finally {
      this.running = false;
    }
  }

  private async recalcular(profissionalId: string) {
    const { error } = await supabaseAdmin.rpc('recalcular_reputacao_profissional', {
      p_profissional_id: profissionalId,
    });
    if (error) throw error;
  }
}

export function startReputacaoWorker() {
  if (!env.REPUTACAO_WORKER_ENABLED) return null;
  const worker = new ReputacaoWorker();
  worker.start();
  logger.info('Worker de reputacao iniciado');
  return worker;
}
