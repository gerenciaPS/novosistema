import {
  ERROR_CODES,
  FotoMaterialUploadTicketSchema,
  type ConfirmarFotoMaterialBody,
  type Material,
  type SolicitarFotoMaterialBody,
  type Usuario,
} from '@quero-cuidar/shared';

import { supabaseAuth } from '../../config/supabase';
import { AppError } from '../../shared/errors/app-error';

const extensionByMime: Record<SolicitarFotoMaterialBody['mimeType'], string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

function requireFamily(usuario: Usuario) {
  if (usuario.tipo !== 'familia') {
    throw new AppError(
      ERROR_CODES.ACESSO_NEGADO,
      'Somente a familia altera a foto do material.',
      403,
    );
  }
}

function storageError() {
  return new AppError(
    ERROR_CODES.SERVICO_DADOS_INDISPONIVEL,
    'Nao foi possivel processar a foto do material.',
    503,
  );
}

function notFound() {
  return new AppError(ERROR_CODES.MATERIAL_NAO_ENCONTRADO, 'Material nao encontrado.', 404);
}

export async function solicitarUploadFotoMaterial(
  usuario: Usuario,
  accessToken: string,
  materialId: string,
  input: SolicitarFotoMaterialBody,
  buscarMaterial: () => Promise<Material>,
) {
  requireFamily(usuario);
  await buscarMaterial();
  const path = `${usuario.id}/${materialId}/${crypto.randomUUID()}.${extensionByMime[input.mimeType]}`;
  const { data, error } = await supabaseAuth(accessToken)
    .storage.from('fotos-materiais')
    .createSignedUploadUrl(path);
  if (error) throw storageError();
  return FotoMaterialUploadTicketSchema.parse({
    bucket: 'fotos-materiais',
    path,
    token: data.token,
  });
}

export async function confirmarFotoMaterial(
  usuario: Usuario,
  accessToken: string,
  materialId: string,
  input: ConfirmarFotoMaterialBody,
  buscarMaterial: () => Promise<Material>,
) {
  requireFamily(usuario);
  await buscarMaterial();
  if (!input.path.startsWith(`${usuario.id}/${materialId}/`)) {
    throw new AppError(ERROR_CODES.ACESSO_NEGADO, 'Foto de material nao autorizada.', 403);
  }
  const client = supabaseAuth(accessToken);
  const { data: oldPath, error } = await client.rpc('confirmar_minha_foto_material', {
    p_material_id: materialId,
    p_path: input.path,
    p_mime_type: input.mimeType,
    p_tamanho_bytes: input.tamanhoBytes,
  });
  if (error) {
    await client.storage.from('fotos-materiais').remove([input.path]);
    if (error.code === 'P0002') throw notFound();
    if (error.code === '22023') {
      throw new AppError(ERROR_CODES.VALIDACAO_FALHOU, 'Arquivo de foto invalido.', 400);
    }
    throw storageError();
  }
  if (typeof oldPath === 'string' && oldPath !== input.path) {
    await client.storage.from('fotos-materiais').remove([oldPath]);
  }
  return buscarMaterial();
}

export async function removerFotoMaterial(
  usuario: Usuario,
  accessToken: string,
  materialId: string,
  buscarMaterial: () => Promise<Material>,
) {
  requireFamily(usuario);
  await buscarMaterial();
  const client = supabaseAuth(accessToken);
  const { data: oldPath, error } = await client.rpc('remover_minha_foto_material', {
    p_material_id: materialId,
  });
  if (error?.code === 'P0002') throw notFound();
  if (error) throw storageError();
  if (typeof oldPath === 'string') {
    const { error: removeError } = await client.storage.from('fotos-materiais').remove([oldPath]);
    if (removeError) throw storageError();
  }
  return buscarMaterial();
}
