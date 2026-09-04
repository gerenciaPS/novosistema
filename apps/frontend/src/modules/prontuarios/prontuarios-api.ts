import type {
  AnexoProntuario,
  AnexoProntuarioUploadTicket,
  AtualizarProntuarioCompletoBody,
  CategoriaAnexoProntuario,
  ProntuarioCompleto,
  SalvarTemplateProntuarioBody,
  TemplateProntuario,
} from '@quero-cuidar/shared';

import { api } from '@/lib/api';
import { getSupabaseStorage } from '@/lib/supabase-storage';

export async function buscarProntuarioCompleto(plantaoId: string) {
  const { data } = await api.get<{ data: ProntuarioCompleto }>(`/plantoes/${plantaoId}/prontuario`);
  return data.data;
}

export async function atualizarProntuarioCompleto(
  plantaoId: string,
  input: AtualizarProntuarioCompletoBody,
) {
  const { data } = await api.put<{ data: ProntuarioCompleto }>(
    `/plantoes/${plantaoId}/prontuario`,
    input,
  );
  return data.data;
}

export async function listarHistoricoProntuarios(pacienteId: string) {
  const { data } = await api.get<{ data: ProntuarioCompleto[] }>(
    `/pacientes/${pacienteId}/prontuarios`,
  );
  return data.data;
}

export async function listarAnexosProntuario(prontuarioId: string) {
  const { data } = await api.get<{ data: AnexoProntuario[] }>(
    `/prontuarios/${prontuarioId}/anexos`,
  );
  return data.data;
}

export async function uploadAnexoProntuario(
  prontuarioId: string,
  file: File,
  categoria: CategoriaAnexoProntuario,
  descricao: string,
) {
  const input = {
    categoria,
    descricao,
    nomeOriginal: file.name,
    mimeType: file.type,
    tamanhoBytes: file.size,
  };
  const ticketResponse = await api.post<{ data: AnexoProntuarioUploadTicket }>(
    `/prontuarios/${prontuarioId}/anexos/upload-url`,
    input,
  );
  const ticket = ticketResponse.data.data;
  const storage = await getSupabaseStorage();
  const { error } = await storage.storage
    .from(ticket.bucket)
    .uploadToSignedUrl(ticket.path, ticket.token, file, { contentType: file.type });
  if (error) throw new Error('Nao foi possivel enviar o anexo ao Storage.');
  const { data } = await api.post<{ data: AnexoProntuario }>(
    `/prontuarios/${prontuarioId}/anexos/confirmar`,
    { ...input, path: ticket.path },
  );
  return data.data;
}

export async function removerAnexoProntuario(prontuarioId: string, anexoId: string) {
  await api.delete(`/prontuarios/${prontuarioId}/anexos/${anexoId}`);
}

export async function buscarTemplateProntuario(pacienteId: string) {
  const { data } = await api.get<{ data: TemplateProntuario | null }>(
    `/pacientes/${pacienteId}/template-prontuario`,
  );
  return data.data;
}

export async function salvarTemplateProntuario(
  pacienteId: string,
  input: SalvarTemplateProntuarioBody,
) {
  const { data } = await api.put<{ data: TemplateProntuario }>(
    `/pacientes/${pacienteId}/template-prontuario`,
    input,
  );
  return data.data;
}

export async function removerTemplateProntuario(pacienteId: string) {
  await api.delete(`/pacientes/${pacienteId}/template-prontuario`);
}
