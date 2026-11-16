import type {
  EntrevistaAdmissaoDetalhe,
  EntrevistadorAdmissao,
  ListarProfissionaisEmpresaQuery,
  ProfissionalEmpresaResumo,
  SalvarEntrevistaAdmissaoBody,
  TipoAnexoEntrevista,
} from '@quero-cuidar/shared';

import { api } from '@/lib/api';
import { getSupabaseStorage } from '@/lib/supabase-storage';

export async function verificarAcessoAdmissoes() {
  const { data } = await api.get<{ data: { permitido: true } }>('/admissoes/acesso');
  return data.data;
}

export async function listarEntrevistadoresAdmissao() {
  const { data } = await api.get<{ data: EntrevistadorAdmissao[] }>(
    '/admissoes/entrevistadores',
  );
  return data.data;
}

export async function listarProfissionaisEmpresa(query: ListarProfissionaisEmpresaQuery) {
  const { data } = await api.get<{ data: ProfissionalEmpresaResumo[] }>(
    '/admissoes/profissionais',
    { params: query },
  );
  return data.data;
}

export async function obterEntrevistaAdmissao(id: string) {
  const { data } = await api.get<{ data: EntrevistaAdmissaoDetalhe }>(
    `/admissoes/entrevistas/${id}`,
  );
  return data.data;
}

export async function criarEntrevistaAdmissao(input: SalvarEntrevistaAdmissaoBody) {
  const { data } = await api.post<{ data: { id: string } }>('/admissoes/entrevistas', input);
  return data.data;
}

export async function salvarEntrevistaAdmissao(
  id: string,
  input: SalvarEntrevistaAdmissaoBody,
) {
  const { data } = await api.patch<{ data: { id: string } }>(
    `/admissoes/entrevistas/${id}`,
    input,
  );
  return data.data;
}

export async function finalizarEntrevistaAdmissao(
  id: string,
  input: SalvarEntrevistaAdmissaoBody,
) {
  const { data } = await api.post<{ data: { id: string } }>(
    `/admissoes/entrevistas/${id}/finalizar`,
    input,
  );
  return data.data;
}

export async function enviarAnexoEntrevista(
  entrevistaId: string,
  tipo: TipoAnexoEntrevista,
  file: File,
) {
  const input = { tipo, mimeType: file.type, tamanhoBytes: file.size };
  const ticketResponse = await api.post<{ data: { path: string; token: string } }>(
    `/admissoes/entrevistas/${entrevistaId}/upload-url`,
    input,
  );
  const ticket = ticketResponse.data.data;
  const storage = await getSupabaseStorage();
  const uploaded = await storage.storage
    .from('entrevistas-admissao')
    .uploadToSignedUrl(ticket.path, ticket.token, file, { contentType: file.type });
  if (uploaded.error) throw new Error('Nao foi possivel enviar o anexo.');
  const { data } = await api.post<{ data: { id: string } }>(
    `/admissoes/entrevistas/${entrevistaId}/anexos`,
    { ...input, path: ticket.path },
  );
  return data.data;
}
