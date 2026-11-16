import {
  AtribuicaoMensalResultadoSchema,
  ERROR_CODES,
  type AtribuirPlantoesMensaisBody,
  type CancelarPlantaoMensalBody,
  type CriarEspacoExtraBody,
  type EditarEspacoMensalBody,
  type SalvarConfiguracaoCasaBody,
  type Usuario,
  type VincularGestorPacienteBody,
} from '@quero-cuidar/shared';

import { supabaseAuth } from '../../config/supabase';
import { AppError } from '../../shared/errors/app-error';
import { mapGestaoEscalaError } from './gestao-escala.errors';
import {
  mapCasaGestaoMensal,
  mapEspacoGestaoMensal,
  mapHistoricoEspacoGestao,
  type CasaGestaoMensalRow,
  type EspacoGestaoMensalRow,
  type HistoricoEspacoGestaoRow,
} from './gestao-escala.mappers';

function requireManager(usuario: Usuario) {
  if (usuario.tipo !== 'gestor_escala' && usuario.tipo !== 'admin') {
    throw new AppError(ERROR_CODES.ACESSO_NEGADO, 'Voce nao tem permissao para esta acao.', 403);
  }
}

export class GestaoEscalaMensalService {
  async listarCasasMensais(usuario: Usuario, accessToken: string) {
    requireManager(usuario);
    const { data, error } = await supabaseAuth(accessToken).rpc('listar_casas_gestao_mensal');
    if (error) throw mapGestaoEscalaError(error);
    return ((data ?? []) as CasaGestaoMensalRow[]).map(mapCasaGestaoMensal);
  }

  async salvarConfiguracaoCasa(
    usuario: Usuario,
    accessToken: string,
    pacienteId: string,
    input: SalvarConfiguracaoCasaBody,
  ) {
    requireManager(usuario);
    const { data, error } = await supabaseAuth(accessToken).rpc('salvar_configuracao_casa_gestao', {
      p_paciente_id: pacienteId,
      p_modalidade: input.modalidade,
      p_dias_semana: input.diasSemana,
      p_horario_dia_inicio: input.horarioDiaInicio,
      p_horario_dia_fim: input.horarioDiaFim,
      p_horario_noite_inicio: input.horarioNoiteInicio,
      p_horario_noite_fim: input.horarioNoiteFim,
      p_valor_padrao: input.valorPadrao,
      p_pagador_padrao_id: input.pagadorPadraoId,
    });
    if (error) throw mapGestaoEscalaError(error);
    return { id: data as string };
  }

  async gerarCompetencia(usuario: Usuario, accessToken: string, pacienteId: string, mes: string) {
    requireManager(usuario);
    const { data, error } = await supabaseAuth(accessToken).rpc('gerar_competencia_escala_gestao', {
      p_paciente_id: pacienteId,
      p_mes: mes,
    });
    if (error) throw mapGestaoEscalaError(error);
    return { id: data as string };
  }

  async listarEspacosMensais(
    usuario: Usuario,
    accessToken: string,
    pacienteId: string,
    mes: string,
  ) {
    requireManager(usuario);
    const { data, error } = await supabaseAuth(accessToken).rpc('listar_espacos_gestao_mensal', {
      p_paciente_id: pacienteId,
      p_mes: mes,
    });
    if (error) throw mapGestaoEscalaError(error);
    return ((data ?? []) as EspacoGestaoMensalRow[]).map(mapEspacoGestaoMensal);
  }

  async publicarCompetencia(usuario: Usuario, accessToken: string, competenciaId: string) {
    requireManager(usuario);
    const { data, error } = await supabaseAuth(accessToken).rpc(
      'publicar_competencia_escala_gestao',
      { p_competencia_id: competenciaId },
    );
    if (error) throw mapGestaoEscalaError(error);
    return { id: data as string };
  }

  async criarEspacoExtra(
    usuario: Usuario,
    accessToken: string,
    competenciaId: string,
    input: CriarEspacoExtraBody,
  ) {
    requireManager(usuario);
    const { data, error } = await supabaseAuth(accessToken).rpc('criar_espaco_extra_gestao', {
      p_competencia_id: competenciaId,
      p_inicio: input.inicio,
      p_fim: input.fim,
      p_valor: input.valor,
      p_motivo_codigo: input.motivoCodigo,
      p_motivo_texto: input.motivoTexto,
    });
    if (error) throw mapGestaoEscalaError(error);
    return { id: data as string };
  }

  async atribuirPlantoesMensais(
    usuario: Usuario,
    accessToken: string,
    input: AtribuirPlantoesMensaisBody,
  ) {
    requireManager(usuario);
    const { data, error } = await supabaseAuth(accessToken).rpc('atribuir_plantoes_gestao_mensal', {
      p_espaco_ids: input.espacoIds,
      p_profissional_id: input.profissionalId,
      p_valor: input.valor,
      p_pagador_id: input.pagadorId,
      p_quem_paga: input.quemPaga,
      p_destinatario_nota: input.destinatarioNota,
      p_transporte_tipo: input.transporteTipo,
      p_transporte_valor: input.transporteValor,
      p_observacoes: input.observacoes,
      p_aceitar_risco_mei: input.aceitarRiscoMei,
      p_motivo_codigo: input.motivoCodigo,
      p_motivo_texto: input.motivoTexto,
    });
    if (error) throw mapGestaoEscalaError(error);
    return AtribuicaoMensalResultadoSchema.parse(data);
  }

  async editarEspacoMensal(
    usuario: Usuario,
    accessToken: string,
    espacoId: string,
    input: EditarEspacoMensalBody,
  ) {
    requireManager(usuario);
    const { data, error } = await supabaseAuth(accessToken).rpc('editar_espaco_gestao_mensal', {
      p_espaco_id: espacoId,
      p_plantao_id: input.plantaoId,
      p_inicio: input.inicio,
      p_fim: input.fim,
      p_valor: input.valor,
      p_observacoes: input.observacoes,
      p_motivo_codigo: input.motivoCodigo,
      p_motivo_texto: input.motivoTexto,
    });
    if (error) throw mapGestaoEscalaError(error);
    return { id: data as string };
  }

  async cancelarPlantaoMensal(
    usuario: Usuario,
    accessToken: string,
    plantaoId: string,
    input: CancelarPlantaoMensalBody,
  ) {
    requireManager(usuario);
    const { data, error } = await supabaseAuth(accessToken).rpc('cancelar_plantao_gestao_mensal', {
      p_plantao_id: plantaoId,
      p_motivo_codigo: input.motivoCodigo,
      p_motivo_texto: input.motivoTexto,
    });
    if (error) throw mapGestaoEscalaError(error);
    return { id: data as string };
  }

  async listarHistoricoEspaco(usuario: Usuario, accessToken: string, espacoId: string) {
    requireManager(usuario);
    const { data, error } = await supabaseAuth(accessToken).rpc('listar_historico_espaco_gestao', {
      p_espaco_id: espacoId,
    });
    if (error) throw mapGestaoEscalaError(error);
    return ((data ?? []) as HistoricoEspacoGestaoRow[]).map(mapHistoricoEspacoGestao);
  }

  async vincularGestorPaciente(
    usuario: Usuario,
    accessToken: string,
    input: VincularGestorPacienteBody,
  ) {
    if (usuario.tipo !== 'admin') {
      throw new AppError(ERROR_CODES.ACESSO_NEGADO, 'Voce nao tem permissao para esta acao.', 403);
    }
    const { data, error } = await supabaseAuth(accessToken).rpc('vincular_gestor_paciente_gestao', {
      p_gestor_email: input.gestorEmail,
      p_paciente_id: input.pacienteId,
    });
    if (error) throw mapGestaoEscalaError(error);
    return { id: data as string };
  }
}
