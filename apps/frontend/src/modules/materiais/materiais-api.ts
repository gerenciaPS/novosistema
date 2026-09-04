import type {
  AlertaMaterial,
  AtualizarMaterialBody,
  ConsumirMaterialBody,
  CriarMaterialBody,
  FotoMaterialUploadTicket,
  Material,
  RelatorioMateriais,
} from '@quero-cuidar/shared';

import { api } from '@/lib/api';
import { getSupabaseStorage } from '@/lib/supabase-storage';

export async function listarMateriais(pacienteId: string) {
  const { data } = await api.get<{ data: Material[] }>(`/pacientes/${pacienteId}/materiais`);
  return data.data;
}

export async function criarMaterial(pacienteId: string, input: CriarMaterialBody) {
  const { data } = await api.post<{ data: Material }>(`/pacientes/${pacienteId}/materiais`, input);
  return data.data;
}

export async function atualizarMaterial(materialId: string, input: AtualizarMaterialBody) {
  const { data } = await api.patch<{ data: Material }>(`/materiais/${materialId}`, input);
  return data.data;
}

export async function excluirMaterial(materialId: string) {
  await api.delete(`/materiais/${materialId}`);
}

export async function consumirMaterial(materialId: string, input: ConsumirMaterialBody) {
  const { data } = await api.post<{ data: { id: string } }>(
    `/materiais/${materialId}/consumir`,
    input,
  );
  return data.data;
}

export async function buscarRelatorioMateriais(pacienteId: string, mes: string) {
  const { data } = await api.get<{ data: RelatorioMateriais }>(
    `/pacientes/${pacienteId}/materiais/relatorio`,
    { params: { mes } },
  );
  return data.data;
}

export async function listarAlertasMateriais(pacienteId: string) {
  const { data } = await api.get<{ data: AlertaMaterial[] }>(
    `/pacientes/${pacienteId}/alertas-materiais`,
  );
  return data.data;
}

export async function uploadFotoMaterial(materialId: string, file: File) {
  const input = { mimeType: file.type, tamanhoBytes: file.size };
  const ticketResponse = await api.post<{ data: FotoMaterialUploadTicket }>(
    `/materiais/${materialId}/foto/upload-url`,
    input,
  );
  const ticket = ticketResponse.data.data;
  const storage = await getSupabaseStorage();
  const { error } = await storage.storage
    .from(ticket.bucket)
    .uploadToSignedUrl(ticket.path, ticket.token, file, { contentType: file.type });
  if (error) throw new Error('Nao foi possivel enviar a foto ao Storage.');
  const { data } = await api.post<{ data: Material }>(`/materiais/${materialId}/foto/confirmar`, {
    ...input,
    path: ticket.path,
  });
  return data.data;
}

export async function removerFotoMaterial(materialId: string) {
  const { data } = await api.delete<{ data: Material }>(`/materiais/${materialId}/foto`);
  return data.data;
}
