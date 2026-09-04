import {
  AvaliacaoPublicaSchema,
  AvaliacaoRecebidaSchema,
  ERROR_CODES,
  ReputacaoProfissionalSchema,
  type CriarAvaliacaoBody,
  type ResponderAvaliacaoBody,
  type Usuario,
} from '@quero-cuidar/shared';

import { supabaseAuth } from '../../config/supabase';
import { AppError } from '../../shared/errors/app-error';
import type { AvaliacoesServiceContract } from './avaliacoes.types';

interface AvaliacaoPublicaRow {
  id: string;
  nota: number;
  comentario_publico: string;
  resposta_profissional: string | null;
  respondida_em: string | null;
  criado_em: string;
}

interface ReputacaoRow {
  profissional_id: string;
  score: number;
  selo: 'bronze' | 'prata' | 'ouro' | null;
  media_notas: number;
  total_avaliacoes: number;
  total_plantoes: number;
  taxa_conclusao: number;
  tempo_medio_resposta_min: number | null;
  consistencia: number;
  total_cancelamentos: number;
  atualizado_em: string | null;
}

interface AvaliacaoRecebidaRow {
  id: string;
  plantao_id: string;
  tipo: string;
  nota: number;
  comentario_publico: string | null;
  comentario_privado: string | null;
  resposta_profissional: string | null;
  respondida_em: string | null;
  criado_em: string;
}

function dadosIndisponiveis() {
  return new AppError(
    ERROR_CODES.SERVICO_DADOS_INDISPONIVEL,
    'Nao foi possivel acessar as avaliacoes.',
    503,
  );
}

export class AvaliacoesService implements AvaliacoesServiceContract {
  async criar(
    _usuario: Usuario,
    accessToken: string,
    plantaoId: string,
    input: CriarAvaliacaoBody,
  ) {
    const { data, error } = await supabaseAuth(accessToken).rpc('criar_avaliacao', {
      p_plantao_id: plantaoId,
      p_nota: input.nota,
      p_comentario_publico: input.comentarioPublico || null,
      p_comentario_privado: input.comentarioPrivado || null,
    });
    if (error?.code === '23505') {
      throw new AppError(ERROR_CODES.AVALIACAO_JA_REALIZADA, 'Voce ja avaliou este plantao.', 409);
    }
    if (error && ['42501', 'P0002', '23514'].includes(error.code)) {
      throw new AppError(
        ERROR_CODES.AVALIACAO_INDISPONIVEL,
        'A avaliacao fica disponivel apos o plantao e o pagamento confirmados.',
        409,
      );
    }
    if (error || typeof data !== 'string') throw dadosIndisponiveis();
    return { id: data };
  }

  async listarPublicas(accessToken: string, profissionalId: string) {
    const { data, error } = await supabaseAuth(accessToken).rpc('listar_avaliacoes_publicas', {
      p_profissional_id: profissionalId,
      p_limite: 20,
    });
    if (error) throw dadosIndisponiveis();
    return ((data ?? []) as AvaliacaoPublicaRow[]).map((row) =>
      AvaliacaoPublicaSchema.parse({
        id: row.id,
        nota: Number(row.nota),
        comentarioPublico: row.comentario_publico,
        respostaProfissional: row.resposta_profissional,
        respondidaEm: row.respondida_em,
        criadoEm: row.criado_em,
      }),
    );
  }

  async obterReputacao(accessToken: string, profissionalId: string) {
    const { data, error } = await supabaseAuth(accessToken).rpc('obter_reputacao_profissional', {
      p_profissional_id: profissionalId,
    });
    if (error) throw dadosIndisponiveis();
    const row = ((data ?? []) as ReputacaoRow[])[0];
    if (!row) {
      throw new AppError(
        ERROR_CODES.PROFISSIONAL_NAO_ENCONTRADO,
        'Profissional nao encontrado.',
        404,
      );
    }
    return ReputacaoProfissionalSchema.parse({
      profissionalId: row.profissional_id,
      score: Number(row.score),
      selo: row.selo,
      mediaNotas: Number(row.media_notas),
      totalAvaliacoes: row.total_avaliacoes,
      totalPlantoes: row.total_plantoes,
      taxaConclusao: Number(row.taxa_conclusao),
      tempoMedioRespostaMin: row.tempo_medio_resposta_min,
      consistencia: Number(row.consistencia),
      totalCancelamentos: row.total_cancelamentos,
      atualizadoEm: row.atualizado_em,
    });
  }

  async listarRecebidas(accessToken: string) {
    const { data, error } = await supabaseAuth(accessToken).rpc('listar_avaliacoes_recebidas');
    if (error) throw dadosIndisponiveis();
    return ((data ?? []) as AvaliacaoRecebidaRow[]).map((row) =>
      AvaliacaoRecebidaSchema.parse({
        id: row.id,
        plantaoId: row.plantao_id,
        tipo: row.tipo,
        nota: Number(row.nota),
        comentarioPublico: row.comentario_publico,
        comentarioPrivado: row.comentario_privado,
        respostaProfissional: row.resposta_profissional,
        respondidaEm: row.respondida_em,
        criadoEm: row.criado_em,
      }),
    );
  }

  async responder(accessToken: string, avaliacaoId: string, input: ResponderAvaliacaoBody) {
    const { data, error } = await supabaseAuth(accessToken).rpc('responder_avaliacao_publica', {
      p_avaliacao_id: avaliacaoId,
      p_resposta: input.resposta,
    });
    if (error && ['42501', 'P0001'].includes(error.code)) {
      throw new AppError(
        ERROR_CODES.AVALIACAO_RESPOSTA_INDISPONIVEL,
        'Esta avaliacao nao esta disponivel para resposta.',
        409,
      );
    }
    if (error || typeof data !== 'string') throw dadosIndisponiveis();
    return { respondidaEm: data };
  }
}
