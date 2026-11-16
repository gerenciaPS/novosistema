import type {
  AtivarEscalaAssistenciaBody,
  AtualizarObservacaoEspacoBody,
  AtualizarHorarioEspacoBody,
  CalendarioAssistencia,
  CriarEscalaAssistenciaBody,
  DesativarEspacoBody,
  EscalaAssistencia,
  EscalarFamiliarBody,
  PreviaEscalaAssistencia,
  PreferenciaValoresCalendario,
  VisaoCalendario,
} from '@quero-cuidar/shared';

import { api } from '@/lib/api';

export async function buscarCalendario(
  pacienteId: string,
  input: { inicio: string; fim: string; visao: VisaoCalendario },
) {
  const { data } = await api.get<{ data: CalendarioAssistencia }>(
    `/pacientes/${pacienteId}/calendario`,
    { params: input },
  );
  return data.data;
}

export async function buscarPreferenciaValoresCalendario() {
  const { data } = await api.get<{ data: PreferenciaValoresCalendario }>(
    '/calendario/preferencias',
  );
  return data.data;
}

export async function atualizarPreferenciaValoresCalendario(input: PreferenciaValoresCalendario) {
  const { data } = await api.patch<{ data: PreferenciaValoresCalendario }>(
    '/calendario/preferencias',
    input,
  );
  return data.data;
}

export async function criarEscalaAssistencia(
  pacienteId: string,
  input: CriarEscalaAssistenciaBody,
) {
  const { data } = await api.post<{ data: EscalaAssistencia }>(
    `/pacientes/${pacienteId}/escalas`,
    input,
  );
  return data.data;
}

export async function previsualizarEscalaAssistencia(
  pacienteId: string,
  input: CriarEscalaAssistenciaBody,
) {
  const { data } = await api.post<{ data: PreviaEscalaAssistencia }>(
    `/pacientes/${pacienteId}/escalas/previa`,
    input,
  );
  return data.data;
}

export async function buscarEscalaAssistencia(pacienteId: string, escalaId: string) {
  const { data } = await api.get<{ data: EscalaAssistencia }>(
    `/pacientes/${pacienteId}/escalas/${escalaId}`,
  );
  return data.data;
}

export async function atualizarEscalaAssistencia(
  pacienteId: string,
  escalaId: string,
  input: CriarEscalaAssistenciaBody,
) {
  const { data } = await api.put<{ data: EscalaAssistencia }>(
    `/pacientes/${pacienteId}/escalas/${escalaId}`,
    input,
  );
  return data.data;
}

export async function encerrarEscalaAssistencia(pacienteId: string, escalaId: string) {
  const { data } = await api.patch<{ data: { id: string } }>(
    `/pacientes/${pacienteId}/escalas/${escalaId}/encerrar`,
  );
  return data.data;
}

export async function ativarEscalaAssistencia(
  pacienteId: string,
  escalaId: string,
  input: AtivarEscalaAssistenciaBody,
) {
  const { data } = await api.patch<{ data: EscalaAssistencia }>(
    `/pacientes/${pacienteId}/escalas/${escalaId}/ativar`,
    input,
  );
  return data.data;
}

export async function excluirEscalaAssistencia(pacienteId: string, escalaId: string) {
  const { data } = await api.delete<{ data: { id: string } }>(
    `/pacientes/${pacienteId}/escalas/${escalaId}`,
  );
  return data.data;
}

export async function escalarFamiliar(espacoId: string, input: EscalarFamiliarBody) {
  const { data } = await api.patch<{ data: { id: string } }>(
    `/calendario/espacos/${espacoId}/familiar`,
    input,
  );
  return data.data;
}

export async function removerFamiliar(espacoId: string) {
  const { data } = await api.delete<{ data: { id: string } }>(
    `/calendario/espacos/${espacoId}/familiar`,
  );
  return data.data;
}

export async function desativarEspaco(espacoId: string, input: DesativarEspacoBody) {
  const { data } = await api.patch<{ data: { id: string } }>(
    `/calendario/espacos/${espacoId}/desativar`,
    input,
  );
  return data.data;
}

export async function reativarEspaco(espacoId: string) {
  const { data } = await api.patch<{ data: { id: string } }>(
    `/calendario/espacos/${espacoId}/reativar`,
  );
  return data.data;
}

export async function atualizarObservacaoEspaco(
  espacoId: string,
  input: AtualizarObservacaoEspacoBody,
) {
  const { data } = await api.patch<{ data: { id: string } }>(
    `/calendario/espacos/${espacoId}/observacao`,
    input,
  );
  return data.data;
}

export async function atualizarHorarioEspaco(espacoId: string, input: AtualizarHorarioEspacoBody) {
  const { data } = await api.patch<{ data: { id: string } }>(
    `/calendario/espacos/${espacoId}/horario`,
    input,
  );
  return data.data;
}
