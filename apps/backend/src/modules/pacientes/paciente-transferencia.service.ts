import {
  ERROR_CODES,
  TransferenciaPacienteSchema,
  type SolicitarTransferenciaPacienteBody,
  type TransferenciaPaciente,
  type Usuario,
} from '@quero-cuidar/shared';

import { supabaseAuth } from '../../config/supabase';
import { AppError } from '../../shared/errors/app-error';

interface TransferenciaRow {
  id: string;
  paciente_id: string;
  familia_origem_id: string;
  familia_destino_id: string;
  paciente_nome: string;
  familia_origem_nome: string;
  motivo: string;
  status: TransferenciaPaciente['status'];
  criado_em: string;
  expira_em: string;
  respondido_em: string | null;
}

function map(row: TransferenciaRow) {
  return TransferenciaPacienteSchema.parse({
    id: row.id,
    pacienteId: row.paciente_id,
    familiaOrigemId: row.familia_origem_id,
    familiaDestinoId: row.familia_destino_id,
    pacienteNome: row.paciente_nome,
    familiaOrigemNome: row.familia_origem_nome,
    motivo: row.motivo,
    status: row.status,
    criadoEm: row.criado_em,
    expiraEm: row.expira_em,
    respondidoEm: row.respondido_em,
  });
}

function requireFamily(usuario: Usuario) {
  if (usuario.tipo !== 'familia' || !usuario.perfilCompleto) {
    throw new AppError(
      ERROR_CODES.ACESSO_NEGADO,
      'Somente familias completas podem transferir cuidado.',
      403,
    );
  }
}

function invalidTransferMessage(message = '') {
  if (message.includes('fotos_pendentes')) {
    return 'Remova antes as fotos do cliente assistido e dos materiais.';
  }
  if (message.includes('plantao_ativo')) {
    return 'Conclua ou cancele os plantoes operacionais antes da transferencia.';
  }
  return 'Esta transferencia de cuidado nao pode ser realizada.';
}

const invalidTransferCodes = new Set(['P0001', '23505', '22023']);

function rpcError(error: { code?: string; message?: string } | null) {
  if (error?.code === 'P0002') {
    return new AppError(
      ERROR_CODES.TRANSFERENCIA_PACIENTE_NAO_ENCONTRADA,
      'Transferencia ou familia de destino nao encontrada.',
      404,
    );
  }
  if (invalidTransferCodes.has(error?.code ?? '')) {
    return new AppError(
      ERROR_CODES.TRANSFERENCIA_PACIENTE_INVALIDA,
      invalidTransferMessage(error?.message),
      409,
    );
  }
  return new AppError(
    ERROR_CODES.SERVICO_DADOS_INDISPONIVEL,
    'Nao foi possivel processar a transferencia de cuidado.',
    503,
  );
}

export async function listarTransferenciasPaciente(usuario: Usuario, accessToken: string) {
  requireFamily(usuario);
  const { data, error } = await supabaseAuth(accessToken)
    .from('transferencias_paciente')
    .select('*')
    .order('criado_em', { ascending: false })
    .returns<TransferenciaRow[]>();
  if (error) throw rpcError(error);
  return (data ?? []).map(map);
}

export async function solicitarTransferenciaPaciente(
  usuario: Usuario,
  accessToken: string,
  pacienteId: string,
  input: SolicitarTransferenciaPacienteBody,
) {
  requireFamily(usuario);
  const { data, error } = await supabaseAuth(accessToken)
    .rpc('solicitar_minha_transferencia_paciente', {
      p_paciente_id: pacienteId,
      p_email_destino: input.emailDestino,
      p_motivo: input.motivo,
    })
    .single<TransferenciaRow>();
  if (error || !data) throw rpcError(error);
  return map(data);
}

export async function responderTransferenciaPaciente(
  usuario: Usuario,
  accessToken: string,
  transferenciaId: string,
  aceitar: boolean,
) {
  requireFamily(usuario);
  const { data, error } = await supabaseAuth(accessToken)
    .rpc('responder_minha_transferencia_paciente', {
      p_transferencia_id: transferenciaId,
      p_aceitar: aceitar,
    })
    .single<TransferenciaRow>();
  if (error || !data) throw rpcError(error);
  return map(data);
}

export async function cancelarTransferenciaPaciente(
  usuario: Usuario,
  accessToken: string,
  transferenciaId: string,
) {
  requireFamily(usuario);
  const { data, error } = await supabaseAuth(accessToken)
    .rpc('cancelar_minha_transferencia_paciente', { p_transferencia_id: transferenciaId })
    .single<TransferenciaRow>();
  if (error || !data) throw rpcError(error);
  return map(data);
}
