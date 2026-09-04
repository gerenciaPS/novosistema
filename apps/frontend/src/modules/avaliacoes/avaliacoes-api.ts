import type {
  AvaliacaoPublica,
  AvaliacaoRecebida,
  CriarAvaliacaoBody,
  ReputacaoProfissional,
  ResponderAvaliacaoBody,
} from '@quero-cuidar/shared';

import { api } from '@/lib/api';

export async function criarAvaliacao(plantaoId: string, input: CriarAvaliacaoBody) {
  const { data } = await api.post<{ data: { id: string } }>(
    `/plantoes/${plantaoId}/avaliar`,
    input,
  );
  return data.data;
}

export async function listarAvaliacoesPublicas(profissionalId: string) {
  const { data } = await api.get<{ data: AvaliacaoPublica[] }>(
    `/profissionais/${profissionalId}/avaliacoes`,
  );
  return data.data;
}

export async function listarAvaliacoesRecebidas() {
  const { data } = await api.get<{ data: AvaliacaoRecebida[] }>('/avaliacoes/recebidas');
  return data.data;
}

export async function responderAvaliacao(avaliacaoId: string, input: ResponderAvaliacaoBody) {
  const { data } = await api.post<{ data: { respondidaEm: string } }>(
    `/avaliacoes/${avaliacaoId}/responder`,
    input,
  );
  return data.data;
}

export async function obterReputacaoProfissional(profissionalId: string) {
  const { data } = await api.get<{ data: ReputacaoProfissional }>(
    `/profissionais/${profissionalId}/score`,
  );
  return data.data;
}
