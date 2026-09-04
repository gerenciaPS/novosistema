import {
  ERROR_CODES,
  FotoPacienteUploadTicketSchema,
  type Paciente,
  type SolicitarFotoPacienteBody,
  type Usuario,
} from '@quero-cuidar/shared';

import { supabaseAuth } from '../../config/supabase';
import { AppError } from '../../shared/errors/app-error';

const extensionByMime: Record<SolicitarFotoPacienteBody['mimeType'], string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

function storageError() {
  return new AppError(
    ERROR_CODES.SERVICO_DADOS_INDISPONIVEL,
    'Nao foi possivel processar a foto do cliente assistido.',
    503,
  );
}

function notFound() {
  return new AppError(
    ERROR_CODES.PACIENTE_NAO_ENCONTRADO,
    'Cliente assistido nao encontrado.',
    404,
  );
}

export async function solicitarUploadFotoPaciente(
  usuario: Usuario,
  accessToken: string,
  pacienteId: string,
  input: SolicitarFotoPacienteBody,
  validarOwnership: () => Promise<unknown>,
) {
  await validarOwnership();
  const path = `${usuario.id}/${pacienteId}/${crypto.randomUUID()}.${extensionByMime[input.mimeType]}`;
  const { data, error } = await supabaseAuth(accessToken)
    .storage.from('fotos-pacientes')
    .createSignedUploadUrl(path);
  if (error) throw storageError();
  return FotoPacienteUploadTicketSchema.parse({
    bucket: 'fotos-pacientes',
    path,
    token: data.token,
  });
}

export async function confirmarFotoPaciente(
  usuario: Usuario,
  accessToken: string,
  pacienteId: string,
  input: SolicitarFotoPacienteBody & { path: string },
  buscarPaciente: () => Promise<Paciente>,
) {
  await buscarPaciente();
  if (!input.path.startsWith(`${usuario.id}/${pacienteId}/`)) {
    throw new AppError(ERROR_CODES.ACESSO_NEGADO, 'Esta foto nao pertence a sua familia.', 403);
  }
  const client = supabaseAuth(accessToken);
  const { data: oldPath, error } = await client.rpc('confirmar_minha_foto_paciente', {
    p_paciente_id: pacienteId,
    p_path: input.path,
    p_mime_type: input.mimeType,
    p_tamanho_bytes: input.tamanhoBytes,
  });
  if (error?.code === 'P0002') throw notFound();
  if (error?.code === '42501' || error?.code === '22023') {
    throw new AppError(ERROR_CODES.ACESSO_NEGADO, 'Esta foto nao pertence a sua familia.', 403);
  }
  if (error) throw storageError();
  if (typeof oldPath === 'string' && oldPath !== input.path) {
    await client.storage.from('fotos-pacientes').remove([oldPath]);
  }
  return buscarPaciente();
}

export async function removerFotoPaciente(
  accessToken: string,
  pacienteId: string,
  buscarPaciente: () => Promise<Paciente>,
) {
  await buscarPaciente();
  const client = supabaseAuth(accessToken);
  const { data: oldPath, error } = await client.rpc('remover_minha_foto_paciente', {
    p_paciente_id: pacienteId,
  });
  if (error?.code === 'P0002') throw notFound();
  if (error) throw storageError();
  if (typeof oldPath === 'string') {
    await client.storage.from('fotos-pacientes').remove([oldPath]);
  }
  return buscarPaciente();
}
