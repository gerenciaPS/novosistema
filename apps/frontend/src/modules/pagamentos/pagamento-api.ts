import type { MetodoPagamento, Pagamento } from '@quero-cuidar/shared';

import { api } from '@/lib/api';

export async function buscarPagamentoPorPlantao(plantaoId: string) {
  const { data } = await api.get<{ data: Pagamento | null }>(`/pagamentos/plantao/${plantaoId}`);
  return data.data;
}

export async function criarCobranca(plantaoId: string, metodo: MetodoPagamento) {
  const { data } = await api.post<{ data: Pagamento }>('/pagamentos/cobrar', {
    plantaoId,
    metodo,
  });
  return data.data;
}

export async function solicitarEstorno(pagamentoId: string) {
  const { data } = await api.post<{ data: Pagamento }>(`/pagamentos/${pagamentoId}/estornar`);
  return data.data;
}
