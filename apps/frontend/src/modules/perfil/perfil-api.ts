import type {
  EnderecoCep,
  PerfilFamilia,
  PerfilProfissional,
  PerfilStatus,
  SalvarPerfilFamiliaBody,
  SalvarPerfilProfissionalBody,
  DocumentoVerificacaoAdmin,
  RevisarDocumentoProfissionalBody,
} from '@quero-cuidar/shared';

import { api } from '@/lib/api';

export async function getPerfilStatus() {
  const { data } = await api.get<{ data: PerfilStatus }>('/perfil/status');
  return data.data;
}

export async function getPerfil() {
  const { data } = await api.get<{ data: PerfilFamilia | PerfilProfissional | null }>('/perfil');
  return data.data;
}

export async function salvarPerfilProfissional(input: SalvarPerfilProfissionalBody) {
  const { data } = await api.post<{ data: PerfilProfissional }>('/perfil/profissional', input);
  return data.data;
}

export async function salvarPerfilFamilia(input: SalvarPerfilFamiliaBody) {
  const { data } = await api.post<{ data: PerfilFamilia }>('/perfil/familia', input);
  return data.data;
}

export async function buscarCep(cep: string) {
  const { data } = await api.get<{ data: EnderecoCep }>(`/perfil/cep/${cep}`);
  return data.data;
}

export async function listarVerificacoesProfissionais() {
  const { data } = await api.get<{ data: DocumentoVerificacaoAdmin[] }>('/perfil/verificacoes');
  return data.data;
}

export async function revisarDocumentoProfissional(
  documentoId: string,
  input: RevisarDocumentoProfissionalBody,
) {
  const { data } = await api.post<{
    data: { id: string; status: RevisarDocumentoProfissionalBody['status'] };
  }>(`/perfil/verificacoes/${documentoId}/revisar`, input);
  return data.data;
}
