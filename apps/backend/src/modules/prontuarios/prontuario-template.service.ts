import {
  ERROR_CODES,
  TemplateProntuarioSchema,
  type SalvarTemplateProntuarioBody,
  type Usuario,
} from '@quero-cuidar/shared';

import { supabaseAuth } from '../../config/supabase';
import { AppError } from '../../shared/errors/app-error';

interface TemplateRow {
  id: string;
  paciente_id: string;
  nome: string;
  orientacoes_profissional: string;
  atividades_sugeridas: string[];
  campos_adicionais: Array<{ id: string; rotulo: string; obrigatorio: boolean }>;
  criado_em: string;
  atualizado_em: string;
}

function requireFamily(usuario: Usuario) {
  if (usuario.tipo !== 'familia') {
    throw new AppError(ERROR_CODES.ACESSO_NEGADO, 'Somente a familia configura o template.', 403);
  }
}

function map(row: TemplateRow) {
  return TemplateProntuarioSchema.parse({
    id: row.id,
    pacienteId: row.paciente_id,
    nome: row.nome,
    orientacoesProfissional: row.orientacoes_profissional,
    atividadesSugeridas: row.atividades_sugeridas,
    camposAdicionais: row.campos_adicionais,
    criadoEm: row.criado_em,
    atualizadoEm: row.atualizado_em,
  });
}

function dataError() {
  return new AppError(
    ERROR_CODES.SERVICO_DADOS_INDISPONIVEL,
    'Nao foi possivel acessar o template de prontuario.',
    503,
  );
}

export async function buscarTemplateProntuario(
  usuario: Usuario,
  accessToken: string,
  pacienteId: string,
) {
  requireFamily(usuario);
  const { data, error } = await supabaseAuth(accessToken)
    .from('templates_prontuario_paciente')
    .select('*')
    .eq('paciente_id', pacienteId)
    .maybeSingle<TemplateRow>();
  if (error) throw dataError();
  return data ? map(data) : null;
}

export async function salvarTemplateProntuario(
  usuario: Usuario,
  accessToken: string,
  pacienteId: string,
  input: SalvarTemplateProntuarioBody,
) {
  requireFamily(usuario);
  const { data, error } = await supabaseAuth(accessToken)
    .from('templates_prontuario_paciente')
    .upsert(
      {
        paciente_id: pacienteId,
        nome: input.nome,
        orientacoes_profissional: input.orientacoesProfissional,
        atividades_sugeridas: input.atividadesSugeridas,
        campos_adicionais: input.camposAdicionais,
      },
      { onConflict: 'paciente_id' },
    )
    .select('*')
    .single<TemplateRow>();
  if (error || !data) throw dataError();
  return map(data);
}

export async function removerTemplateProntuario(
  usuario: Usuario,
  accessToken: string,
  pacienteId: string,
) {
  requireFamily(usuario);
  const { error } = await supabaseAuth(accessToken)
    .from('templates_prontuario_paciente')
    .delete()
    .eq('paciente_id', pacienteId);
  if (error) throw dataError();
}
