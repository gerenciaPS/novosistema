import type {
  AtualizarCompartilhamentoGestorBody,
  AuditoriaGestaoQuery,
  AtualizarPagadorEmpresaBody,
  ConvidarGestorEscalaBody,
  ConviteGestorEscala,
  ConviteGestorCriado,
  CriarConviteGestorBody,
  EspacoFechamentoMes,
  CriarVinculoGestorBody,
  PagadorEscala,
  DisponibilidadeRegistrada,
  RegistrarDisponibilidadeBody,
  RegistroAuditoriaGestao,
  SemanaGestaoEscala,
  VinculoGestorFamilia,
} from '@quero-cuidar/shared';

import { api } from '@/lib/api';

export async function convidarGestor(input: ConvidarGestorEscalaBody) {
  const { data } = await api.post<{ data: ConviteGestorEscala }>(
    '/gestao-escalas/gestores/convidar',
    input,
  );
  return data.data;
}

export async function listarVinculosGestor() {
  const { data } = await api.get<{ data: VinculoGestorFamilia[] }>(
    '/gestao-escalas/vinculos',
  );
  return data.data;
}

export async function criarVinculoGestor(input: CriarVinculoGestorBody) {
  const { data } = await api.post<{ data: VinculoGestorFamilia }>(
    '/gestao-escalas/vinculos',
    input,
  );
  return data.data;
}

export async function atualizarCompartilhamentoGestor(
  vinculoId: string,
  input: AtualizarCompartilhamentoGestorBody,
) {
  const { data } = await api.patch<{ data: VinculoGestorFamilia }>(
    `/gestao-escalas/vinculos/${vinculoId}/compartilhamento`,
    input,
  );
  return data.data;
}

export async function revogarVinculoGestor(vinculoId: string) {
  await api.delete(`/gestao-escalas/vinculos/${vinculoId}`);
}

export async function listarPagadoresEscala() {
  const { data } = await api.get<{ data: PagadorEscala[] }>('/gestao-escalas/pagadores');
  return data.data;
}

export async function atualizarPagadorEmpresa(input: AtualizarPagadorEmpresaBody) {
  const { data } = await api.patch<{ data: PagadorEscala }>(
    '/gestao-escalas/pagadores/empresa',
    input,
  );
  return data.data;
}

export async function buscarSemanaGestao(
  inicio: string,
  visao: 'profissional' | 'pagador',
) {
  const { data } = await api.get<{ data: SemanaGestaoEscala }>('/gestao-escalas/semana', {
    params: { inicio, visao },
  });
  return data.data;
}

export async function confirmarRiscoSemanal(plantaoId: string) {
  const { data } = await api.post('/gestao-escalas/riscos/confirmar', { plantaoId });
  return data.data;
}

export async function criarConviteGestor(input: CriarConviteGestorBody) {
  const { data } = await api.post<{ data: ConviteGestorCriado }>(
    '/gestao-escalas/convites',
    input,
  );
  return data.data;
}

export async function buscarFechamentoMes(mes: string, pagadorId: string) {
  const { data } = await api.get<{ data: EspacoFechamentoMes[] }>(
    '/gestao-escalas/fechamento',
    { params: { mes, pagadorId } },
  );
  return data.data;
}

export async function atualizarNecessidadeEspaco(espacoId: string, necessario: boolean) {
  const { data } = await api.patch<{ data: { id: string } }>(
    `/gestao-escalas/fechamento/${espacoId}/necessidade`,
    { necessario },
  );
  return data.data;
}

export async function registrarDisponibilidade(input: RegistrarDisponibilidadeBody) {
  const { data } = await api.post<{ data: DisponibilidadeRegistrada }>(
    '/gestao-escalas/disponibilidades',
    input,
  );
  return data.data;
}

export async function listarAuditoriaGestao(query: AuditoriaGestaoQuery) {
  const { data } = await api.get<{ data: RegistroAuditoriaGestao[] }>(
    '/gestao-escalas/auditoria',
    { params: query },
  );
  return data.data;
}
