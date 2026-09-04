import type {
  AtualizarPacienteBody,
  CriarPacienteBody,
  FotoPacienteUploadTicket,
  CriarMedicaoPacienteBody,
  MedicaoPaciente,
  Paciente,
  SolicitarTransferenciaPacienteBody,
  TransferenciaPaciente,
} from '@quero-cuidar/shared';

import { api } from '@/lib/api';
import { getSupabaseStorage } from '@/lib/supabase-storage';

export async function listarPacientes() {
  const { data } = await api.get<{ data: Paciente[] }>('/pacientes');
  return data.data;
}

export async function buscarPaciente(id: string) {
  const { data } = await api.get<{ data: Paciente }>(`/pacientes/${id}`);
  return data.data;
}

export async function criarPaciente(input: CriarPacienteBody) {
  const { data } = await api.post<{ data: Paciente }>('/pacientes', input);
  return data.data;
}

export async function atualizarPaciente(id: string, input: AtualizarPacienteBody) {
  const { data } = await api.patch<{ data: Paciente }>(`/pacientes/${id}`, input);
  return data.data;
}

export async function excluirPaciente(id: string) {
  await api.delete(`/pacientes/${id}`);
}

export async function uploadFotoPaciente(id: string, file: File) {
  const input = { mimeType: file.type, tamanhoBytes: file.size };
  const ticketResponse = await api.post<{ data: FotoPacienteUploadTicket }>(
    `/pacientes/${id}/foto/upload-url`,
    input,
  );
  const ticket = ticketResponse.data.data;
  const storage = await getSupabaseStorage();
  const { error } = await storage.storage
    .from(ticket.bucket)
    .uploadToSignedUrl(ticket.path, ticket.token, file, { contentType: file.type });
  if (error) throw new Error('Nao foi possivel enviar a foto ao Storage.');
  const { data } = await api.post<{ data: Paciente }>(`/pacientes/${id}/foto/confirmar`, {
    ...input,
    path: ticket.path,
  });
  return data.data;
}

export async function removerFotoPaciente(id: string) {
  const { data } = await api.delete<{ data: Paciente }>(`/pacientes/${id}/foto`);
  return data.data;
}

export async function listarMedicoesPaciente(id: string) {
  const { data } = await api.get<{ data: MedicaoPaciente[] }>(`/pacientes/${id}/medicoes`);
  return data.data;
}

export async function criarMedicaoPaciente(id: string, input: CriarMedicaoPacienteBody) {
  const { data } = await api.post<{ data: MedicaoPaciente }>(`/pacientes/${id}/medicoes`, input);
  return data.data;
}

export async function excluirMedicaoPaciente(id: string, medicaoId: string) {
  await api.delete(`/pacientes/${id}/medicoes/${medicaoId}`);
}

export async function listarTransferenciasPaciente() {
  const { data } = await api.get<{ data: TransferenciaPaciente[] }>('/pacientes-transferencias');
  return data.data;
}

export async function solicitarTransferenciaPaciente(
  pacienteId: string,
  input: SolicitarTransferenciaPacienteBody,
) {
  const { data } = await api.post<{ data: TransferenciaPaciente }>(
    `/pacientes/${pacienteId}/transferencias`,
    input,
  );
  return data.data;
}

export async function responderTransferenciaPaciente(id: string, aceitar: boolean) {
  const { data } = await api.post<{ data: TransferenciaPaciente }>(
    `/pacientes-transferencias/${id}/responder`,
    { aceitar },
  );
  return data.data;
}

export async function cancelarTransferenciaPaciente(id: string) {
  const { data } = await api.post<{ data: TransferenciaPaciente }>(
    `/pacientes-transferencias/${id}/cancelar`,
  );
  return data.data;
}
