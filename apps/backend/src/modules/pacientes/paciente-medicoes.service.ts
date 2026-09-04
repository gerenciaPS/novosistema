import {
  ERROR_CODES,
  MedicaoPacienteSchema,
  type CriarMedicaoPacienteBody,
  type MedicaoPaciente,
} from '@quero-cuidar/shared';

import { supabaseAuth } from '../../config/supabase';
import { AppError } from '../../shared/errors/app-error';

interface MedicaoRow {
  id: string;
  paciente_id: string;
  medida_em: string;
  peso: number | null;
  altura: number | null;
  observacoes: string | null;
  criado_em: string;
}

function mapRow(row: MedicaoRow): MedicaoPaciente {
  return MedicaoPacienteSchema.parse({
    id: row.id,
    pacienteId: row.paciente_id,
    medidaEm: row.medida_em,
    peso: row.peso === null ? undefined : Number(row.peso),
    altura: row.altura === null ? undefined : Number(row.altura),
    observacoes: row.observacoes ?? '',
    criadoEm: row.criado_em,
  });
}

function dataError(error?: { code?: string }) {
  if (error?.code === '23505') {
    return new AppError(ERROR_CODES.VALIDACAO_FALHOU, 'Ja existe uma medicao para esta data.', 409);
  }
  return new AppError(
    ERROR_CODES.SERVICO_DADOS_INDISPONIVEL,
    'Nao foi possivel acessar o historico de medicoes.',
    503,
  );
}

function dataAtualSaoPaulo() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export async function listarMedicoesPaciente(
  accessToken: string,
  pacienteId: string,
  validarOwnership: () => Promise<unknown>,
) {
  await validarOwnership();
  const { data, error } = await supabaseAuth(accessToken)
    .from('medicoes_paciente')
    .select('*')
    .eq('paciente_id', pacienteId)
    .order('medida_em', { ascending: true })
    .returns<MedicaoRow[]>();
  if (error) throw dataError(error);
  return (data ?? []).map(mapRow);
}

export async function criarMedicaoPaciente(
  accessToken: string,
  pacienteId: string,
  input: CriarMedicaoPacienteBody,
  validarOwnership: () => Promise<unknown>,
) {
  await validarOwnership();
  if (input.medidaEm > dataAtualSaoPaulo()) {
    throw new AppError(
      ERROR_CODES.VALIDACAO_FALHOU,
      'A data da medicao nao pode estar no futuro.',
      400,
    );
  }
  const { data, error } = await supabaseAuth(accessToken)
    .from('medicoes_paciente')
    .insert({
      paciente_id: pacienteId,
      medida_em: input.medidaEm,
      peso: input.peso ?? null,
      altura: input.altura ?? null,
      observacoes: input.observacoes || null,
    })
    .select('*')
    .single<MedicaoRow>();
  if (error || !data) throw dataError(error);
  return mapRow(data);
}

export async function excluirMedicaoPaciente(
  accessToken: string,
  pacienteId: string,
  medicaoId: string,
  validarOwnership: () => Promise<unknown>,
) {
  await validarOwnership();
  const { error } = await supabaseAuth(accessToken)
    .from('medicoes_paciente')
    .delete()
    .eq('id', medicaoId)
    .eq('paciente_id', pacienteId);
  if (error) throw dataError(error);
}
