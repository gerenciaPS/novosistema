import type {
  CriarPlantaoBody,
  DesistirPlantaoBody,
  InteressePlantao,
  ManifestarInteressePlantaoBody,
  NegociacaoPlantao,
  NegociarPlantaoBody,
  Plantao,
  ReagendamentoPlantao,
  ReagendarPlantaoBody,
  SeriePlantao,
  SolicitarRecorrenciaPlantaoBody,
} from '@quero-cuidar/shared';

import { api } from '@/lib/api';

export async function listarPlantoes() {
  const { data } = await api.get<{ data: Plantao[] }>('/plantoes');
  return data.data;
}

export async function buscarPlantao(id: string) {
  const { data } = await api.get<{ data: Plantao }>(`/plantoes/${id}`);
  return data.data;
}

export async function criarPlantao(input: CriarPlantaoBody) {
  const { data } = await api.post<{ data: Plantao }>('/plantoes', input);
  return data.data;
}

export async function cancelarPlantao(id: string) {
  const { data } = await api.patch<{ data: Plantao }>(`/plantoes/${id}/cancelar`);
  return data.data;
}

export async function desistirPlantao(id: string, input: DesistirPlantaoBody) {
  const { data } = await api.post<{ data: Plantao }>(`/plantoes/${id}/desistir`, input);
  return data.data;
}

export async function aceitarConvitePlantao(id: string) {
  const { data } = await api.post<{ data: Plantao }>(`/plantoes/${id}/aceitar`);
  return data.data;
}

export async function recusarConvitePlantao(id: string) {
  const { data } = await api.post<{ data: Plantao }>(`/plantoes/${id}/recusar`);
  return data.data;
}

export async function manifestarInteresse(id: string, input: ManifestarInteressePlantaoBody) {
  const { data } = await api.post<{ data: InteressePlantao }>(
    `/plantoes/${id}/manifestar-interesse`,
    input,
  );
  return data.data;
}

export async function listarInteressadosPlantao(id: string) {
  const { data } = await api.get<{ data: InteressePlantao[] }>(`/plantoes/${id}/interessados`);
  return data.data;
}

export async function selecionarProfissionalPlantao(id: string, profissionalId: string) {
  const { data } = await api.post<{ data: Plantao }>(
    `/plantoes/${id}/selecionar/${profissionalId}`,
  );
  return data.data;
}

export async function negociarPlantao(id: string, input: NegociarPlantaoBody) {
  const { data } = await api.post<{ data: NegociacaoPlantao }>(`/plantoes/${id}/negociar`, input);
  return data.data;
}

export async function listarNegociacoesPlantao(id: string) {
  const { data } = await api.get<{ data: NegociacaoPlantao[] }>(`/plantoes/${id}/negociacoes`);
  return data.data;
}

export async function aceitarNegociacaoPlantao(id: string, negociacaoId: string) {
  const { data } = await api.post<{ data: Plantao }>(
    `/plantoes/${id}/negociacoes/${negociacaoId}/aceitar`,
  );
  return data.data;
}

export async function recusarNegociacaoPlantao(id: string, negociacaoId: string) {
  const { data } = await api.post<{ data: Plantao }>(
    `/plantoes/${id}/negociacoes/${negociacaoId}/recusar`,
  );
  return data.data;
}

export async function solicitarReagendamentoPlantao(id: string, input: ReagendarPlantaoBody) {
  const { data } = await api.post<{ data: ReagendamentoPlantao }>(
    `/plantoes/${id}/reagendamentos`,
    input,
  );
  return data.data;
}

export async function listarReagendamentosPlantao(id: string) {
  const { data } = await api.get<{ data: ReagendamentoPlantao[] }>(
    `/plantoes/${id}/reagendamentos`,
  );
  return data.data;
}

export async function aceitarReagendamentoPlantao(id: string, solicitacaoId: string) {
  const { data } = await api.post<{ data: Plantao }>(
    `/plantoes/${id}/reagendamentos/${solicitacaoId}/aceitar`,
  );
  return data.data;
}

export async function recusarReagendamentoPlantao(id: string, solicitacaoId: string) {
  const { data } = await api.post<{ data: Plantao }>(
    `/plantoes/${id}/reagendamentos/${solicitacaoId}/recusar`,
  );
  return data.data;
}

export async function solicitarRecorrenciaPlantao(
  id: string,
  input: SolicitarRecorrenciaPlantaoBody,
) {
  const { data } = await api.post<{ data: SeriePlantao }>(`/plantoes/${id}/recorrencia`, input);
  return data.data;
}

export async function buscarRecorrenciaPlantao(id: string) {
  const { data } = await api.get<{ data: SeriePlantao | null }>(`/plantoes/${id}/recorrencia`);
  return data.data;
}

export async function aceitarRecorrenciaPlantao(id: string, serieId: string) {
  const { data } = await api.post<{ data: SeriePlantao }>(
    `/plantoes/${id}/recorrencia/${serieId}/aceitar`,
  );
  return data.data;
}

export async function recusarRecorrenciaPlantao(id: string, serieId: string) {
  const { data } = await api.post<{ data: SeriePlantao }>(
    `/plantoes/${id}/recorrencia/${serieId}/recusar`,
  );
  return data.data;
}
