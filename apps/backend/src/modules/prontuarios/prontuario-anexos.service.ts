import {
  AnexoProntuarioSchema,
  AnexoProntuarioUploadTicketSchema,
  ERROR_CODES,
  type AnexoProntuario,
  type ConfirmarAnexoProntuarioBody,
  type ProntuarioCompleto,
  type SolicitarAnexoProntuarioBody,
  type Usuario,
} from '@quero-cuidar/shared';

import { supabaseAuth } from '../../config/supabase';
import { AppError } from '../../shared/errors/app-error';

interface AnexoRow {
  id: string;
  prontuario_id: string;
  categoria: AnexoProntuario['categoria'];
  nome_original: string;
  mime_type: AnexoProntuario['mimeType'];
  tamanho_bytes: number;
  descricao: string | null;
  path: string;
  criado_por: string;
  criado_em: string;
}

const extensionByMime: Record<SolicitarAnexoProntuarioBody['mimeType'], string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'application/pdf': 'pdf',
};

function dataError() {
  return new AppError(
    ERROR_CODES.SERVICO_DADOS_INDISPONIVEL,
    'Nao foi possivel processar os anexos do prontuario.',
    503,
  );
}

function ensureWritable(usuario: Usuario, prontuario: ProntuarioCompleto) {
  if (usuario.id !== prontuario.profissionalId) {
    throw new AppError(ERROR_CODES.ACESSO_NEGADO, 'Anexo clinico nao autorizado.', 403);
  }
  if (prontuario.status !== 'rascunho' || prontuario.plantaoStatus !== 'em_andamento') {
    throw new AppError(
      ERROR_CODES.PRONTUARIO_INDISPONIVEL,
      'Anexos so podem ser alterados durante o plantao ativo.',
      409,
    );
  }
}

async function mapRow(accessToken: string, row: AnexoRow) {
  const { data, error } = await supabaseAuth(accessToken)
    .storage.from('documentos-paciente')
    .createSignedUrl(row.path, 3600);
  if (error) throw dataError();
  return AnexoProntuarioSchema.parse({
    id: row.id,
    prontuarioId: row.prontuario_id,
    categoria: row.categoria,
    nomeOriginal: row.nome_original,
    mimeType: row.mime_type,
    tamanhoBytes: Number(row.tamanho_bytes),
    descricao: row.descricao ?? '',
    criadoPor: row.criado_por,
    urlAssinada: data.signedUrl,
    criadoEm: row.criado_em,
  });
}

export async function listarAnexosProntuario(
  accessToken: string,
  prontuarioId: string,
  buscarProntuario: () => Promise<ProntuarioCompleto>,
) {
  await buscarProntuario();
  const { data, error } = await supabaseAuth(accessToken)
    .from('anexos_prontuario')
    .select('*')
    .eq('prontuario_id', prontuarioId)
    .order('criado_em', { ascending: false })
    .returns<AnexoRow[]>();
  if (error) throw dataError();
  return Promise.all((data ?? []).map((row) => mapRow(accessToken, row)));
}

export async function solicitarUploadAnexoProntuario(
  usuario: Usuario,
  accessToken: string,
  prontuarioId: string,
  input: SolicitarAnexoProntuarioBody,
  buscarProntuario: () => Promise<ProntuarioCompleto>,
) {
  ensureWritable(usuario, await buscarProntuario());
  const path = `${usuario.id}/${prontuarioId}/${crypto.randomUUID()}.${extensionByMime[input.mimeType]}`;
  const { data, error } = await supabaseAuth(accessToken)
    .storage.from('documentos-paciente')
    .createSignedUploadUrl(path);
  if (error) throw dataError();
  return AnexoProntuarioUploadTicketSchema.parse({
    bucket: 'documentos-paciente',
    path,
    token: data.token,
  });
}

export async function confirmarAnexoProntuario(
  usuario: Usuario,
  accessToken: string,
  prontuarioId: string,
  input: ConfirmarAnexoProntuarioBody,
  buscarProntuario: () => Promise<ProntuarioCompleto>,
) {
  ensureWritable(usuario, await buscarProntuario());
  if (!input.path.startsWith(`${usuario.id}/${prontuarioId}/`)) {
    throw new AppError(ERROR_CODES.ACESSO_NEGADO, 'Anexo clinico nao autorizado.', 403);
  }
  const client = supabaseAuth(accessToken);
  const { data: id, error } = await client.rpc('confirmar_meu_anexo_prontuario', {
    p_prontuario_id: prontuarioId,
    p_path: input.path,
    p_categoria: input.categoria,
    p_nome_original: input.nomeOriginal,
    p_mime_type: input.mimeType,
    p_tamanho_bytes: input.tamanhoBytes,
    p_descricao: input.descricao,
  });
  if (error) {
    await client.storage.from('documentos-paciente').remove([input.path]);
    if (error.code === '54000') {
      throw new AppError(ERROR_CODES.VALIDACAO_FALHOU, 'Limite de 10 anexos atingido.', 409);
    }
    if (error.code === '22023') {
      throw new AppError(ERROR_CODES.VALIDACAO_FALHOU, 'Arquivo de anexo invalido.', 400);
    }
    if (error.code === '42501') {
      throw new AppError(ERROR_CODES.ACESSO_NEGADO, 'Anexo clinico nao autorizado.', 403);
    }
    if (error.code === 'P0002') {
      throw new AppError(ERROR_CODES.PRONTUARIO_INDISPONIVEL, 'Anexo nao encontrado.', 404);
    }
    throw dataError();
  }
  const anexos = await listarAnexosProntuario(accessToken, prontuarioId, buscarProntuario);
  const anexo = anexos.find((item) => item.id === id);
  if (!anexo) throw dataError();
  return anexo;
}

export async function removerAnexoProntuario(
  usuario: Usuario,
  accessToken: string,
  prontuarioId: string,
  anexoId: string,
  buscarProntuario: () => Promise<ProntuarioCompleto>,
) {
  ensureWritable(usuario, await buscarProntuario());
  const client = supabaseAuth(accessToken);
  const { data: path, error } = await client.rpc('remover_meu_anexo_prontuario', {
    p_prontuario_id: prontuarioId,
    p_anexo_id: anexoId,
  });
  if (error?.code === 'P0002') {
    throw new AppError(ERROR_CODES.PRONTUARIO_INDISPONIVEL, 'Anexo nao encontrado.', 404);
  }
  if (error) throw dataError();
  if (typeof path === 'string') {
    const { error: storageError } = await client.storage.from('documentos-paciente').remove([path]);
    if (storageError) throw dataError();
  }
}
