/* eslint-disable max-lines, complexity */
import {
  DadosPediatricosSchema,
  DadosTipo1Schema,
  DadosTipo2Schema,
  DadosTipo3Schema,
  ERROR_CODES,
  ProntuarioCompletoSchema,
  type AtualizarProntuarioCompletoBody,
  type ConfirmarAnexoProntuarioBody,
  type DadosPediatricos,
  type DadosTipo1,
  type DadosTipo2,
  type DadosTipo3,
  type ProntuarioCompleto,
  type SolicitarAnexoProntuarioBody,
  type SalvarTemplateProntuarioBody,
  type TipoProntuarioCompleto,
  type Usuario,
} from '@quero-cuidar/shared';

import { supabaseAuth } from '../../config/supabase';
import { AppError } from '../../shared/errors/app-error';
import {
  confirmarAnexoProntuario,
  listarAnexosProntuario,
  removerAnexoProntuario,
  solicitarUploadAnexoProntuario,
} from './prontuario-anexos.service';
import type { ProntuariosServiceContract } from './prontuarios.types';
import {
  buscarTemplateProntuario,
  removerTemplateProntuario,
  salvarTemplateProntuario,
} from './prontuario-template.service';

type AuthClient = ReturnType<typeof supabaseAuth>;

interface ProntuarioRow {
  id: string;
  plantao_id: string;
  paciente_id: string;
  profissional_id: string;
  tipo: TipoProntuarioCompleto;
  status: 'rascunho' | 'finalizado';
  variacao_pediatrica: boolean;
  completo: boolean;
  descricao_cuidado: string;
  intercorrencias: string;
  tarefas_executadas: boolean;
  criado_em: string;
  atualizado_em: string;
  assinado_em: string | null;
  finalizado_em: string | null;
  template_snapshot: Record<string, unknown> | null;
  respostas_campos_template: Record<string, string>;
  plantoes?: {
    familia_id: string;
    profissional_id: string | null;
    status: string;
  } | null;
  pacientes?: { nome_completo: string } | null;
}

function dataError() {
  return new AppError(
    ERROR_CODES.SERVICO_DADOS_INDISPONIVEL,
    'Nao foi possivel acessar o prontuario.',
    503,
  );
}

function unavailable(message = 'Prontuario nao encontrado.') {
  return new AppError(ERROR_CODES.PRONTUARIO_INDISPONIVEL, message, 404);
}

function lista(value: unknown) {
  return Array.isArray(value) ? value : [];
}

export function prontuarioEstaCompleto(
  input: AtualizarProntuarioCompletoBody,
  variacaoPediatrica: boolean,
) {
  const common = input.descricaoCuidado.trim().length >= 10 && input.tarefasExecutadas;
  const pediatrico =
    !variacaoPediatrica || (input.pediatrico?.orientacoesResponsavel.trim().length ?? 0) >= 10;
  if (!common || !pediatrico) return false;
  if (input.tipo === 'tipo1') {
    return (
      input.dados.estadoGeral.trim().length >= 10 &&
      input.dados.atividadesRealizadas.trim().length >= 5 &&
      input.dados.confirmacaoTecnica
    );
  }
  if (input.tipo === 'tipo2') {
    return (
      input.dados.estadoGeralInicial.trim().length >= 10 &&
      input.dados.mobilidade.trim().length >= 2 &&
      input.dados.integridadePele.trim().length >= 2
    );
  }
  const vitais = input.dados.sinaisVitais;
  return (
    input.dados.estadoClinico.trim().length >= 10 &&
    input.dados.condutaClinica.trim().length >= 5 &&
    Object.values(vitais).every((value) => value !== null)
  );
}

export function camposTemplateEstaoCompletos(
  snapshot: Record<string, unknown> | null,
  respostas: Record<string, string>,
) {
  if (!snapshot) return true;
  const campos = Array.isArray(snapshot.camposAdicionais) ? snapshot.camposAdicionais : [];
  return campos.every((campo) => {
    if (!campo || typeof campo !== 'object') return false;
    const item = campo as { id?: unknown; obrigatorio?: unknown };
    if (item.obrigatorio !== true) return true;
    return typeof item.id === 'string' && Boolean(respostas[item.id]?.trim());
  });
}

export class ProntuariosService implements ProntuariosServiceContract {
  buscarTemplate(usuario: Usuario, accessToken: string, pacienteId: string) {
    return buscarTemplateProntuario(usuario, accessToken, pacienteId);
  }

  salvarTemplate(
    usuario: Usuario,
    accessToken: string,
    pacienteId: string,
    input: SalvarTemplateProntuarioBody,
  ) {
    return salvarTemplateProntuario(usuario, accessToken, pacienteId, input);
  }

  removerTemplate(usuario: Usuario, accessToken: string, pacienteId: string) {
    return removerTemplateProntuario(usuario, accessToken, pacienteId);
  }

  private prontuario(usuario: Usuario, accessToken: string, prontuarioId: string) {
    return () => this.buscarPorId(usuario, accessToken, prontuarioId);
  }

  private async buscarRow(client: AuthClient, campo: 'id' | 'plantao_id', value: string) {
    const { data, error } = await client
      .from('prontuarios_minimos')
      .select('*, plantoes!inner(familia_id,profissional_id,status), pacientes(nome_completo)')
      .eq(campo, value)
      .maybeSingle<ProntuarioRow>();
    if (error) throw dataError();
    if (!data) throw unavailable('O prontuario so fica disponivel depois do check-in.');
    return data;
  }

  private ensureParticipante(usuario: Usuario, row: ProntuarioRow) {
    if (usuario.id !== row.plantoes?.familia_id && usuario.id !== row.plantoes?.profissional_id) {
      throw unavailable();
    }
  }

  private async profissionalNome(client: AuthClient, profissionalId: string) {
    const { data } = await client.rpc('nome_profissional_visivel', {
      p_profissional_id: profissionalId,
    });
    return typeof data === 'string' ? data : null;
  }

  private async dadosTipo1(client: AuthClient, prontuarioId: string): Promise<DadosTipo1> {
    const { data, error } = await client
      .from('prontuarios_tipo1')
      .select('*')
      .eq('prontuario_id', prontuarioId)
      .maybeSingle<Record<string, unknown>>();
    if (error) throw dataError();
    return DadosTipo1Schema.parse({
      estadoGeral: data?.estado_geral,
      nivelConsciencia: data?.nivel_consciencia,
      humor: data?.humor,
      segurancaAmbiente: lista(data?.seguranca_ambiente),
      riscoQueda: data?.risco_queda,
      avds: lista(data?.avds),
      atividadesRealizadas: data?.atividades_realizadas,
      confirmacaoTecnica: data?.confirmacao_tecnica,
    });
  }

  private async dadosTipo2(client: AuthClient, prontuarioId: string): Promise<DadosTipo2> {
    const { data, error } = await client
      .from('prontuarios_tipo2')
      .select('*')
      .eq('prontuario_id', prontuarioId)
      .maybeSingle<Record<string, unknown>>();
    if (error) throw dataError();
    return DadosTipo2Schema.parse({
      estadoGeralInicial: data?.estado_geral_inicial,
      mobilidade: data?.mobilidade,
      higiene: lista(data?.higiene),
      conforto: lista(data?.conforto),
      integridadePele: data?.integridade_pele,
      alimentacaoHidratacao: lista(data?.alimentacao_hidratacao),
      medicacoes: lista(data?.medicacoes),
      eliminacoes: lista(data?.eliminacoes),
      sinaisVitais: data?.sinais_vitais ?? {},
      sono: data?.sono,
      orientacoesProximoPlantao: data?.orientacoes_proximo_plantao,
    });
  }

  private async dadosTipo3(client: AuthClient, prontuarioId: string): Promise<DadosTipo3> {
    const { data, error } = await client
      .from('prontuarios_tipo3')
      .select('*')
      .eq('prontuario_id', prontuarioId)
      .maybeSingle<Record<string, unknown>>();
    if (error) throw dataError();
    return DadosTipo3Schema.parse({
      estadoClinico: data?.estado_clinico,
      suporteVital: lista(data?.suporte_vital),
      dispositivos: lista(data?.dispositivos),
      procedimentos: lista(data?.procedimentos),
      sinaisVitais: {
        paSistolica: data?.pa_sistolica ?? null,
        paDiastolica: data?.pa_diastolica ?? null,
        fc: data?.fc ?? null,
        fr: data?.fr ?? null,
        temperatura: data?.temperatura ?? null,
        saturacaoO2: data?.saturacao_o2 ?? null,
        glicemia: data?.glicemia ?? null,
      },
      nutricao: data?.nutricao,
      eliminacoes: lista(data?.eliminacoes),
      integridadePele: data?.integridade_pele,
      intercorrenciasCriticas: data?.intercorrencias_criticas,
      condutaClinica: data?.conduta_clinica,
      comunicacaoMedico: data?.comunicacao_medico,
    });
  }

  private async dados(client: AuthClient, row: ProntuarioRow) {
    if (row.tipo === 'tipo1') return this.dadosTipo1(client, row.id);
    if (row.tipo === 'tipo2') return this.dadosTipo2(client, row.id);
    return this.dadosTipo3(client, row.id);
  }

  private async pediatrico(
    client: AuthClient,
    row: ProntuarioRow,
  ): Promise<DadosPediatricos | null> {
    if (!row.variacao_pediatrica) return null;
    const { data, error } = await client
      .from('prontuarios_pediatricos')
      .select('*')
      .eq('prontuario_id', row.id)
      .maybeSingle<Record<string, unknown>>();
    if (error) throw dataError();
    return DadosPediatricosSchema.parse({
      orientacoesResponsavel: data?.orientacoes_responsavel,
      alertasPediatricos: data?.alertas_pediatricos,
      materiaisEducativos: lista(data?.materiais_educativos),
    });
  }

  private async map(client: AuthClient, row: ProntuarioRow): Promise<ProntuarioCompleto> {
    const [dados, pediatrico, profissionalNome] = await Promise.all([
      this.dados(client, row),
      this.pediatrico(client, row),
      this.profissionalNome(client, row.profissional_id),
    ]);
    return ProntuarioCompletoSchema.parse({
      id: row.id,
      plantaoId: row.plantao_id,
      pacienteId: row.paciente_id,
      profissionalId: row.profissional_id,
      tipo: row.tipo,
      status: row.status,
      plantaoStatus: row.plantoes?.status,
      variacaoPediatrica: row.variacao_pediatrica,
      completo: row.completo,
      descricaoCuidado: row.descricao_cuidado,
      intercorrencias: row.intercorrencias,
      tarefasExecutadas: row.tarefas_executadas,
      dados,
      pediatrico,
      template: row.template_snapshot,
      respostasTemplate: row.respostas_campos_template,
      pacienteNome: row.pacientes?.nome_completo ?? null,
      profissionalNome,
      criadoEm: row.criado_em,
      atualizadoEm: row.atualizado_em,
      assinadoEm: row.assinado_em,
      finalizadoEm: row.finalizado_em,
    });
  }

  async buscarPorPlantao(usuario: Usuario, accessToken: string, plantaoId: string) {
    const client = supabaseAuth(accessToken);
    const row = await this.buscarRow(client, 'plantao_id', plantaoId);
    this.ensureParticipante(usuario, row);
    return this.map(client, row);
  }

  async buscarPorId(usuario: Usuario, accessToken: string, prontuarioId: string) {
    const client = supabaseAuth(accessToken);
    const row = await this.buscarRow(client, 'id', prontuarioId);
    this.ensureParticipante(usuario, row);
    return this.map(client, row);
  }

  private async salvarDados(
    client: AuthClient,
    prontuarioId: string,
    input: AtualizarProntuarioCompletoBody,
  ) {
    if (input.tipo === 'tipo1') {
      const { error } = await client.from('prontuarios_tipo1').upsert({
        prontuario_id: prontuarioId,
        estado_geral: input.dados.estadoGeral,
        nivel_consciencia: input.dados.nivelConsciencia,
        humor: input.dados.humor,
        seguranca_ambiente: input.dados.segurancaAmbiente,
        risco_queda: input.dados.riscoQueda,
        avds: input.dados.avds,
        atividades_realizadas: input.dados.atividadesRealizadas,
        confirmacao_tecnica: input.dados.confirmacaoTecnica,
      });
      if (error) throw dataError();
      return;
    }
    if (input.tipo === 'tipo2') {
      const { error } = await client.from('prontuarios_tipo2').upsert({
        prontuario_id: prontuarioId,
        estado_geral_inicial: input.dados.estadoGeralInicial,
        mobilidade: input.dados.mobilidade,
        higiene: input.dados.higiene,
        conforto: input.dados.conforto,
        integridade_pele: input.dados.integridadePele,
        alimentacao_hidratacao: input.dados.alimentacaoHidratacao,
        medicacoes: input.dados.medicacoes,
        eliminacoes: input.dados.eliminacoes,
        sinais_vitais: input.dados.sinaisVitais,
        sono: input.dados.sono,
        orientacoes_proximo_plantao: input.dados.orientacoesProximoPlantao,
      });
      if (error) throw dataError();
      return;
    }
    const vitais = input.dados.sinaisVitais;
    const { error } = await client.from('prontuarios_tipo3').upsert({
      prontuario_id: prontuarioId,
      estado_clinico: input.dados.estadoClinico,
      suporte_vital: input.dados.suporteVital,
      dispositivos: input.dados.dispositivos,
      procedimentos: input.dados.procedimentos,
      pa_sistolica: vitais.paSistolica,
      pa_diastolica: vitais.paDiastolica,
      fc: vitais.fc,
      fr: vitais.fr,
      temperatura: vitais.temperatura,
      saturacao_o2: vitais.saturacaoO2,
      glicemia: vitais.glicemia,
      nutricao: input.dados.nutricao,
      eliminacoes: input.dados.eliminacoes,
      integridade_pele: input.dados.integridadePele,
      intercorrencias_criticas: input.dados.intercorrenciasCriticas,
      conduta_clinica: input.dados.condutaClinica,
      comunicacao_medico: input.dados.comunicacaoMedico,
    });
    if (error) throw dataError();
  }

  private async salvarPediatrico(
    client: AuthClient,
    prontuarioId: string,
    input?: DadosPediatricos,
  ) {
    if (!input) return;
    const { error } = await client.from('prontuarios_pediatricos').upsert({
      prontuario_id: prontuarioId,
      orientacoes_responsavel: input.orientacoesResponsavel,
      alertas_pediatricos: input.alertasPediatricos,
      materiais_educativos: input.materiaisEducativos,
    });
    if (error) throw dataError();
  }

  async atualizar(
    usuario: Usuario,
    accessToken: string,
    plantaoId: string,
    input: AtualizarProntuarioCompletoBody,
  ) {
    const client = supabaseAuth(accessToken);
    const row = await this.buscarRow(client, 'plantao_id', plantaoId);
    if (row.profissional_id !== usuario.id) throw unavailable();
    if (row.status !== 'rascunho' || row.plantoes?.status !== 'em_andamento') {
      throw new AppError(
        ERROR_CODES.PRONTUARIO_INDISPONIVEL,
        'O prontuario so pode ser editado durante o plantao ativo.',
        409,
      );
    }
    if (row.tipo !== input.tipo) {
      throw new AppError(
        ERROR_CODES.VALIDACAO_FALHOU,
        'O tipo informado nao corresponde ao prontuario do paciente.',
        400,
      );
    }
    await Promise.all([
      this.salvarDados(client, row.id, input),
      row.variacao_pediatrica
        ? this.salvarPediatrico(client, row.id, input.pediatrico)
        : Promise.resolve(),
    ]);
    const respostasTemplate = input.respostasTemplate ?? row.respostas_campos_template;
    const { error } = await client
      .from('prontuarios_minimos')
      .update({
        descricao_cuidado: input.descricaoCuidado,
        intercorrencias: input.intercorrencias,
        tarefas_executadas: input.tarefasExecutadas,
        completo:
          prontuarioEstaCompleto(input, row.variacao_pediatrica) &&
          camposTemplateEstaoCompletos(row.template_snapshot, respostasTemplate),
        respostas_campos_template: respostasTemplate,
      })
      .eq('id', row.id)
      .eq('status', 'rascunho');
    if (error) throw dataError();
    return this.buscarPorPlantao(usuario, accessToken, plantaoId);
  }

  async listarHistorico(usuario: Usuario, accessToken: string, pacienteId: string) {
    if (usuario.tipo !== 'familia') {
      throw new AppError(ERROR_CODES.ACESSO_NEGADO, 'Somente a familia acessa o historico.', 403);
    }
    const client = supabaseAuth(accessToken);
    const { data: patient, error: patientError } = await client
      .from('pacientes')
      .select('id')
      .eq('id', pacienteId)
      .eq('familia_id', usuario.id)
      .is('deletado_em', null)
      .maybeSingle<{ id: string }>();
    if (patientError) throw dataError();
    if (!patient) throw unavailable('Pessoa assistida nao encontrada.');
    const { data, error } = await client
      .from('prontuarios_minimos')
      .select('*, plantoes!inner(familia_id,profissional_id,status), pacientes(nome_completo)')
      .eq('paciente_id', pacienteId)
      .order('criado_em', { ascending: false })
      .returns<ProntuarioRow[]>();
    if (error) throw dataError();
    return Promise.all((data ?? []).map((row) => this.map(client, row)));
  }

  async listarAnexos(usuario: Usuario, accessToken: string, prontuarioId: string) {
    return listarAnexosProntuario(
      accessToken,
      prontuarioId,
      this.prontuario(usuario, accessToken, prontuarioId),
    );
  }

  async solicitarUploadAnexo(
    usuario: Usuario,
    accessToken: string,
    prontuarioId: string,
    input: SolicitarAnexoProntuarioBody,
  ) {
    return solicitarUploadAnexoProntuario(
      usuario,
      accessToken,
      prontuarioId,
      input,
      this.prontuario(usuario, accessToken, prontuarioId),
    );
  }

  async confirmarAnexo(
    usuario: Usuario,
    accessToken: string,
    prontuarioId: string,
    input: ConfirmarAnexoProntuarioBody,
  ) {
    return confirmarAnexoProntuario(
      usuario,
      accessToken,
      prontuarioId,
      input,
      this.prontuario(usuario, accessToken, prontuarioId),
    );
  }

  async removerAnexo(usuario: Usuario, accessToken: string, prontuarioId: string, anexoId: string) {
    return removerAnexoProntuario(
      usuario,
      accessToken,
      prontuarioId,
      anexoId,
      this.prontuario(usuario, accessToken, prontuarioId),
    );
  }
}
