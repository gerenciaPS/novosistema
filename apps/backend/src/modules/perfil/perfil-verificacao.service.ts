import {
  DocumentoVerificacaoAdminSchema,
  ERROR_CODES,
  type DocumentoVerificacaoAdmin,
  type RevisarDocumentoProfissionalBody,
  type Usuario,
} from '@quero-cuidar/shared';

import { supabaseAuth } from '../../config/supabase';
import { AppError } from '../../shared/errors/app-error';

interface DocumentoRevisaoRow {
  id: string;
  usuario_id: string;
  tipo: DocumentoVerificacaoAdmin['tipo'];
  status: DocumentoVerificacaoAdmin['status'];
  motivo_rejeicao: string | null;
  atualizado_em: string;
  storage_path: string;
  profissional_nome: string;
  profissional_email: string;
  profissional_tipo: DocumentoVerificacaoAdmin['profissionalTipo'];
}

function requireAdmin(usuario: Usuario) {
  if (usuario.tipo !== 'admin') {
    throw new AppError(
      ERROR_CODES.ACESSO_NEGADO,
      'Somente administradores revisam documentos.',
      403,
    );
  }
}

function dataError(error?: { code?: string }) {
  if (error?.code === '42501') {
    return new AppError(ERROR_CODES.ACESSO_NEGADO, 'Acesso administrativo necessario.', 403);
  }
  return new AppError(
    ERROR_CODES.SERVICO_DADOS_INDISPONIVEL,
    'Nao foi possivel consultar a verificacao documental.',
    503,
  );
}

export async function listarVerificacoesProfissionais(
  usuario: Usuario,
  accessToken: string,
): Promise<DocumentoVerificacaoAdmin[]> {
  requireAdmin(usuario);
  const client = supabaseAuth(accessToken);
  const { data, error } = await client.rpc('listar_documentos_profissionais_revisao');
  if (error) throw dataError(error);
  const rows = (data ?? []) as unknown as DocumentoRevisaoRow[];

  return Promise.all(
    rows.map(async (row) => {
      const signed = await client.storage
        .from('documentos-profissional')
        .createSignedUrl(row.storage_path, 900);
      if (signed.error) throw dataError();
      return DocumentoVerificacaoAdminSchema.parse({
        id: row.id,
        usuarioId: row.usuario_id,
        tipo: row.tipo,
        status: row.status,
        motivoRejeicao: row.motivo_rejeicao,
        atualizadoEm: row.atualizado_em,
        profissionalNome: row.profissional_nome,
        profissionalEmail: row.profissional_email,
        profissionalTipo: row.profissional_tipo,
        arquivoUrl: signed.data.signedUrl,
      });
    }),
  );
}

export async function revisarDocumentoProfissional(
  usuario: Usuario,
  accessToken: string,
  documentoId: string,
  input: RevisarDocumentoProfissionalBody,
) {
  requireAdmin(usuario);
  const { data, error } = await supabaseAuth(accessToken).rpc('revisar_documento_profissional', {
    p_documento_id: documentoId,
    p_status: input.status,
    p_motivo: input.motivo || null,
  });
  if (error) throw dataError(error);
  return { id: String(data), status: input.status };
}
