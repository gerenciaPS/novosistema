import type {
  BuscaProfissionaisQuery,
  BuscaProfissionaisResponse,
  ProfissionalPublico,
} from '@quero-cuidar/shared';

import { api } from '@/lib/api';

export async function buscarProfissionais(params: BuscaProfissionaisQuery) {
  const { data } = await api.get<BuscaProfissionaisResponse>('/profissionais/buscar', { params });
  return data;
}

export async function detalharProfissional(profissionalId: string) {
  const { data } = await api.get<{
    data: { profissional: ProfissionalPublico; favorito: boolean };
  }>(`/profissionais/${profissionalId}`);
  return data.data;
}

export async function listarFavoritos() {
  const { data } = await api.get<{ data: ProfissionalPublico[] }>('/favoritos');
  return data.data;
}

export async function favoritarProfissional(profissionalId: string) {
  await api.post(`/favoritos/${profissionalId}`);
}

export async function desfavoritarProfissional(profissionalId: string) {
  await api.delete(`/favoritos/${profissionalId}`);
}
