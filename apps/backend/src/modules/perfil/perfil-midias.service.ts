import {
  ERROR_CODES,
  UploadPerfilTicketSchema,
  type ConfirmarUploadPerfilBody,
  type SolicitarUploadPerfilBody,
  type UploadPerfilTicket,
  type Usuario,
} from '@quero-cuidar/shared';

import { supabaseAuth } from '../../config/supabase';
import { AppError } from '../../shared/errors/app-error';
import { getPerfilProfissional } from './perfil-profissional.service';

const extensionByMime: Record<SolicitarUploadPerfilBody['mimeType'], string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/quicktime': 'mov',
  'application/pdf': 'pdf',
};

function requireProfessional(usuario: Usuario) {
  if (usuario.tipo === 'familia' || usuario.tipo === 'empresa' || usuario.tipo === 'admin') {
    throw new AppError(
      ERROR_CODES.ACESSO_NEGADO,
      'Somente profissionais podem enviar arquivos de identidade.',
      403,
    );
  }
}

function uploadLocation(usuarioId: string, input: SolicitarUploadPerfilBody) {
  const id = crypto.randomUUID();
  const extension = extensionByMime[input.mimeType];
  if (input.tipo === 'foto_ao_vivo') {
    return { bucket: 'fotos-perfil' as const, path: `${usuarioId}/foto/${id}.${extension}` };
  }
  if (input.tipo === 'video_apresentacao') {
    return {
      bucket: 'videos-apresentacao' as const,
      path: `${usuarioId}/video/${id}.${extension}`,
    };
  }
  return {
    bucket: 'documentos-profissional' as const,
    path: `${usuarioId}/${input.tipoDocumento}/${id}.${extension}`,
  };
}

function storageError() {
  return new AppError(
    ERROR_CODES.SERVICO_DADOS_INDISPONIVEL,
    'Nao foi possivel preparar o envio do arquivo.',
    503,
  );
}

export async function solicitarUploadPerfil(
  usuario: Usuario,
  accessToken: string,
  input: SolicitarUploadPerfilBody,
): Promise<UploadPerfilTicket> {
  requireProfessional(usuario);
  const perfil = await getPerfilProfissional(usuario, accessToken);
  if (!perfil) {
    throw new AppError(
      ERROR_CODES.PERFIL_INCOMPLETO,
      'Salve seus dados profissionais antes de enviar arquivos.',
      409,
    );
  }

  const location = uploadLocation(usuario.id, input);
  const { data, error } = await supabaseAuth(accessToken)
    .storage.from(location.bucket)
    .createSignedUploadUrl(location.path);
  if (error) throw storageError();
  return UploadPerfilTicketSchema.parse({ ...location, token: data.token });
}

export async function confirmarUploadPerfil(
  usuario: Usuario,
  accessToken: string,
  input: ConfirmarUploadPerfilBody,
) {
  requireProfessional(usuario);
  if (!input.path.startsWith(`${usuario.id}/`)) {
    throw new AppError(ERROR_CODES.ACESSO_NEGADO, 'Este arquivo nao pertence a sua conta.', 403);
  }

  const { error } = await supabaseAuth(accessToken).rpc('confirmar_minha_midia_profissional', {
    p_tipo: input.tipo,
    p_path: input.path,
    p_mime_type: input.mimeType,
    p_tamanho_bytes: input.tamanhoBytes,
    p_tipo_documento: input.tipo === 'documento' ? input.tipoDocumento : null,
    p_duracao_segundos: input.tipo === 'video_apresentacao' ? input.duracaoSegundos : null,
  });
  if (error?.code === '42501') {
    throw new AppError(ERROR_CODES.ACESSO_NEGADO, 'Este arquivo nao pertence a sua conta.', 403);
  }
  if (error?.code === 'P0002') {
    throw new AppError(
      ERROR_CODES.ARQUIVO_NAO_ENCONTRADO,
      'O arquivo nao foi encontrado no Storage. Envie novamente.',
      409,
    );
  }
  if (error) throw storageError();

  const perfil = await getPerfilProfissional(usuario, accessToken);
  if (!perfil) throw storageError();
  return perfil;
}
