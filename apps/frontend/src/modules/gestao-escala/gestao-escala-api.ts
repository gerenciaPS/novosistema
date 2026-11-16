import type {
  AtribuicaoMensalResultado,
  AtribuirPlantoesMensaisBody,
  CancelarPlantaoMensalBody,
  CasaGestaoMensal,
  AtualizarCompartilhamentoGestorBody,
  AuditoriaGestaoQuery,
  AtualizarPagadorEmpresaBody,
  ConvidarGestorEscalaBody,
  ConviteGestorEscala,
  ConviteGestorCriado,
  CriarConviteGestorBody,
  CriarEspacoExtraBody,
  EditarEspacoMensalBody,
  EspacoGestaoMensal,
  HistoricoEspacoGestao,
  EspacoFechamentoMes,
  CriarVinculoGestorBody,
  PagadorEscala,
  DisponibilidadeRegistrada,
  RegistrarDisponibilidadeBody,
  RegistroAuditoriaGestao,
  SemanaGestaoEscala,
  SalvarConfiguracaoCasaBody,
  VinculoGestorFamilia,
  VincularGestorPacienteBody,
} from '@quero-cuidar/shared';

import { api } from '@/lib/api';

export async function listarCasasGestaoMensal() {
  const { data } = await api.get<{ data: CasaGestaoMensal[] }>('/gestao-escalas/mensal/casas');
  return data.data;
}

export async function salvarConfiguracaoCasa(
  pacienteId: string,
  input: SalvarConfiguracaoCasaBody,
) {
  const { data } = await api.put<{ data: { id: string } }>(
    `/gestao-escalas/mensal/casas/${pacienteId}/configuracao`,
    input,
  );
  return data.data;
}

export async function gerarCompetenciaMensal(pacienteId: string, mes: string) {
  const { data } = await api.post<{ data: { id: string } }>(
    `/gestao-escalas/mensal/casas/${pacienteId}/competencias`,
    { mes },
  );
  return data.data;
}

export async function listarEspacosGestaoMensal(pacienteId: string, mes: string) {
  const { data } = await api.get<{ data: EspacoGestaoMensal[] }>(
    `/gestao-escalas/mensal/casas/${pacienteId}/espacos`,
    { params: { mes } },
  );
  return data.data;
}

export async function publicarCompetenciaMensal(competenciaId: string) {
  const { data } = await api.post<{ data: { id: string } }>(
    `/gestao-escalas/mensal/competencias/${competenciaId}/publicar`,
  );
  return data.data;
}

export async function criarEspacoExtraMensal(competenciaId: string, input: CriarEspacoExtraBody) {
  const { data } = await api.post<{ data: { id: string } }>(
    `/gestao-escalas/mensal/competencias/${competenciaId}/extras`,
    input,
  );
  return data.data;
}

export async function atribuirPlantoesMensais(input: AtribuirPlantoesMensaisBody) {
  const { data } = await api.post<{ data: AtribuicaoMensalResultado }>(
    '/gestao-escalas/mensal/atribuicoes',
    input,
  );
  return data.data;
}

export async function editarEspacoMensal(espacoId: string, input: EditarEspacoMensalBody) {
  const { data } = await api.patch<{ data: { id: string } }>(
    `/gestao-escalas/mensal/espacos/${espacoId}`,
    input,
  );
  return data.data;
}

export async function cancelarPlantaoMensal(plantaoId: string, input: CancelarPlantaoMensalBody) {
  const { data } = await api.post<{ data: { id: string } }>(
    `/gestao-escalas/mensal/plantoes/${plantaoId}/cancelar`,
    input,
  );
  return data.data;
}

export async function listarHistoricoEspaco(espacoId: string) {
  const { data } = await api.get<{ data: HistoricoEspacoGestao[] }>(
    `/gestao-escalas/mensal/espacos/${espacoId}/historico`,
  );
  return data.data;
}

export async function vincularGestorPaciente(input: VincularGestorPacienteBody) {
  const { data } = await api.post<{ data: { id: string } }>(
    '/gestao-escalas/mensal/vinculos-paciente',
    input,
  );
  return data.data;
}

export async function convidarGestor(input: ConvidarGestorEscalaBody) {
  const { data } = await api.post<{ data: ConviteGestorEscala }>(
    '/gestao-escalas/gestores/convidar',
    input,
  );
  return data.data;
}

export async function listarVinculosGestor() {
  const { data } = await api.get<{ data: VinculoGestorFamilia[] }>('/gestao-escalas/vinculos');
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

export async function buscarSemanaGestao(inicio: string, visao: 'profissional' | 'pagador') {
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
  const { data } = await api.post<{ data: ConviteGestorCriado }>('/gestao-escalas/convites', input);
  return data.data;
}

export async function buscarFechamentoMes(mes: string, pagadorId: string) {
  const { data } = await api.get<{ data: EspacoFechamentoMes[] }>('/gestao-escalas/fechamento', {
    params: { mes, pagadorId },
  });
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
  const { data } = await api.get<{ data: RegistroAuditoriaGestao[] }>('/gestao-escalas/auditoria', {
    params: query,
  });
  return data.data;
}
