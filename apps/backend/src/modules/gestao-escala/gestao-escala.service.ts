import {
  ConviteGestorCriadoSchema,
  DisponibilidadeRegistradaSchema,
  EspacoFechamentoMesSchema,
  AceiteRiscoSemanalSchema,
  ERROR_CODES,
  ProfissionalGestaoEscalaSchema,
  SemanaGestaoEscalaSchema,
  type AtualizarCompartilhamentoGestorBody,
  type AtualizarPagadorEmpresaBody,
  type ConvidarGestorEscalaBody,
  type CriarConviteGestorBody,
  type FechamentoMesQuery,
  type RegistrarDisponibilidadeBody,
  type CriarVinculoGestorBody,
  type SemanaGestaoQuery,
  type Usuario,
  type AuditoriaGestaoQuery,
} from '@quero-cuidar/shared';

import { supabaseAuth } from '../../config/supabase';
import { AppError } from '../../shared/errors/app-error';
import { listarAuditoriaGestao } from './gestao-escala.audit';
import { convidarGestorCommand } from './gestao-escala-command.service';
import { mapGestaoEscalaError } from './gestao-escala.errors';
import {
  mapPagador,
  mapVinculo,
  somarDias,
  type AceiteRiscoRow,
  type EspacoSemanaRow,
  type EspacoFechamentoRow,
  type PagadorRow,
  type PlantaoSemanaRow,
  type ProfissionalGestaoRow,
  type VinculoRow,
} from './gestao-escala.mappers';
import type { GestaoEscalaServiceContract } from './gestao-escala.types';
import { GestaoEscalaMensalService } from './gestao-escala-mensal.service';

function requireType(usuario: Usuario, tipos: Usuario['tipo'][]) {
  if (!tipos.includes(usuario.tipo)) {
    throw new AppError(ERROR_CODES.ACESSO_NEGADO, 'Voce nao tem permissao para esta acao.', 403);
  }
}

export class GestaoEscalaService
  extends GestaoEscalaMensalService
  implements GestaoEscalaServiceContract
{
  async convidarGestor(usuario: Usuario, input: ConvidarGestorEscalaBody) {
    requireType(usuario, ['admin']);
    return convidarGestorCommand(usuario, input);
  }

  async listarVinculos(usuario: Usuario, accessToken: string) {
    requireType(usuario, ['familia', 'gestor_escala', 'admin']);
    const { data, error } = await supabaseAuth(accessToken).rpc('listar_meus_vinculos_gestor');
    if (error) throw mapGestaoEscalaError(error);
    return ((data ?? []) as VinculoRow[]).map(mapVinculo);
  }

  async criarVinculo(usuario: Usuario, accessToken: string, input: CriarVinculoGestorBody) {
    requireType(usuario, ['familia', 'admin']);
    if (usuario.tipo === 'admin' && !input.familiaEmail) {
      throw new AppError(
        ERROR_CODES.VALIDACAO_FALHOU,
        'Informe o email da familia para criar o vinculo administrativo.',
        400,
      );
    }
    const client = supabaseAuth(accessToken);
    const { data: vinculoId, error } = await client.rpc('vincular_gestor_familia', {
      p_gestor_email: input.gestorEmail,
      p_familia_email: input.familiaEmail ?? null,
    });
    if (error) throw mapGestaoEscalaError(error);
    const vinculos = await this.listarVinculos(usuario, accessToken);
    const vinculo = vinculos.find((item) => item.id === vinculoId);
    if (!vinculo) throw mapGestaoEscalaError({});
    return vinculo;
  }

  async revogarVinculo(usuario: Usuario, accessToken: string, vinculoId: string) {
    requireType(usuario, ['familia', 'admin']);
    const { error } = await supabaseAuth(accessToken).rpc('revogar_vinculo_gestor', {
      p_vinculo_id: vinculoId,
    });
    if (error) throw mapGestaoEscalaError(error);
  }

  async atualizarCompartilhamento(
    usuario: Usuario,
    accessToken: string,
    vinculoId: string,
    input: AtualizarCompartilhamentoGestorBody,
  ) {
    requireType(usuario, ['familia']);
    const client = supabaseAuth(accessToken);
    const { error } = await client.rpc('atualizar_compartilhamento_gestor', {
      p_vinculo_id: vinculoId,
      p_categoria: input.categoria,
      p_habilitado: input.habilitado,
    });
    if (error) throw mapGestaoEscalaError(error);
    const vinculos = await this.listarVinculos(usuario, accessToken);
    const vinculo = vinculos.find((item) => item.id === vinculoId);
    if (!vinculo) throw mapGestaoEscalaError({});
    return vinculo;
  }

  async listarPagadores(usuario: Usuario, accessToken: string) {
    requireType(usuario, ['familia', 'gestor_escala', 'admin']);
    const { data, error } = await supabaseAuth(accessToken).rpc('listar_pagadores_gestao');
    if (error) throw mapGestaoEscalaError(error);
    return ((data ?? []) as PagadorRow[]).map(mapPagador);
  }

  async atualizarPagadorEmpresa(
    usuario: Usuario,
    accessToken: string,
    input: AtualizarPagadorEmpresaBody,
  ) {
    requireType(usuario, ['admin']);
    const { data: pagadorId, error } = await supabaseAuth(accessToken).rpc(
      'atualizar_pagador_empresa',
      { p_nome: input.nome, p_cnpj: input.cnpj },
    );
    if (error) throw mapGestaoEscalaError(error);
    const pagadores = await this.listarPagadores(usuario, accessToken);
    const pagador = pagadores.find((item) => item.id === pagadorId);
    if (!pagador) throw mapGestaoEscalaError({});
    return pagador;
  }

  async buscarSemana(usuario: Usuario, accessToken: string, query: SemanaGestaoQuery) {
    requireType(usuario, ['gestor_escala', 'admin']);
    const client = supabaseAuth(accessToken);
    const [profissionaisResult, pagadores, plantoesResult, espacosResult] = await Promise.all([
      client.rpc('listar_profissionais_gestao_escala'),
      this.listarPagadores(usuario, accessToken),
      client.rpc('listar_plantoes_semana_gestao', { p_inicio: query.inicio }),
      client.rpc('listar_espacos_semana_gestao', { p_inicio: query.inicio }),
    ]);
    if (profissionaisResult.error) throw mapGestaoEscalaError(profissionaisResult.error);
    if (plantoesResult.error) throw mapGestaoEscalaError(plantoesResult.error);
    if (espacosResult.error) throw mapGestaoEscalaError(espacosResult.error);

    const profissionais = ((profissionaisResult.data ?? []) as ProfissionalGestaoRow[]).map((row) =>
      ProfissionalGestaoEscalaSchema.parse(row),
    );
    const plantoes = ((plantoesResult.data ?? []) as PlantaoSemanaRow[]).map((row) => ({
      id: row.id,
      pacienteId: row.paciente_id,
      pacienteNome: row.paciente_nome,
      profissionalId: row.profissional_id,
      pagadorId: row.pagador_id,
      inicio: row.inicio,
      fim: row.fim,
      dataLocal: row.data_local,
      turno: row.turno,
      status: row.status,
      convitePendente: row.convite_pendente,
      confirmadoNoLimite: row.confirmado_no_limite,
      excedeLimiteSemanal: row.excede_limite_semanal,
      riscoConfirmado: row.risco_confirmado,
      confirmadosNaSemana: Number(row.confirmados_na_semana),
      pendentesNaSemana: Number(row.pendentes_na_semana),
    }));
    const espacos = ((espacosResult.data ?? []) as EspacoSemanaRow[]).map((row) => ({
      id: row.id,
      pacienteId: row.paciente_id,
      pacienteNome: row.paciente_nome,
      pagadorId: row.pagador_id,
      inicio: row.inicio,
      fim: row.fim,
      dataLocal: row.data_local,
      turno: row.turno,
      status: row.status,
      disponivel: row.disponivel,
    }));
    return SemanaGestaoEscalaSchema.parse({
      inicio: query.inicio,
      fim: somarDias(query.inicio, 6),
      visao: query.visao,
      profissionais,
      pagadores,
      plantoes,
      espacos,
    });
  }

  async criarConvite(usuario: Usuario, accessToken: string, input: CriarConviteGestorBody) {
    requireType(usuario, ['gestor_escala', 'admin']);
    const { data: plantaoId, error } = await supabaseAuth(accessToken).rpc(
      'criar_convite_gestor_espaco',
      {
        p_espaco_id: input.espacoId,
        p_profissional_id: input.profissionalId,
        p_aceitar_risco_duracao: input.aceitarRiscoDuracao,
      },
    );
    if (error) throw mapGestaoEscalaError(error);
    return ConviteGestorCriadoSchema.parse({ plantaoId, status: 'convite_enviado' });
  }

  async buscarFechamentoMes(usuario: Usuario, accessToken: string, query: FechamentoMesQuery) {
    requireType(usuario, ['gestor_escala', 'admin']);
    const { data, error } = await supabaseAuth(accessToken).rpc(
      'listar_espacos_fechamento_gestao',
      { p_pagador_id: query.pagadorId, p_mes: query.mes },
    );
    if (error) throw mapGestaoEscalaError(error);
    return ((data ?? []) as EspacoFechamentoRow[]).map((row) =>
      EspacoFechamentoMesSchema.parse({
        id: row.id,
        pacienteId: row.paciente_id,
        pacienteNome: row.paciente_nome,
        pagadorId: row.pagador_id,
        inicio: row.inicio,
        fim: row.fim,
        dataLocal: row.data_local,
        turno: row.turno,
        situacao: row.situacao,
        podeAlterarNecessidade: row.pode_alterar_necessidade,
      }),
    );
  }

  async atualizarNecessidade(
    usuario: Usuario,
    accessToken: string,
    espacoId: string,
    necessario: boolean,
  ) {
    requireType(usuario, ['gestor_escala', 'admin']);
    const { data, error } = await supabaseAuth(accessToken).rpc(
      'atualizar_necessidade_espaco_gestor',
      { p_espaco_id: espacoId, p_necessario: necessario },
    );
    if (error) throw mapGestaoEscalaError(error);
    return { id: data as string };
  }

  async registrarDisponibilidade(
    usuario: Usuario,
    accessToken: string,
    input: RegistrarDisponibilidadeBody,
  ) {
    requireType(usuario, ['gestor_escala', 'admin']);
    const { data, error } = await supabaseAuth(accessToken).rpc(
      'registrar_disponibilidade_gestor',
      {
        p_pagador_id: input.pagadorId,
        p_mes: input.mes,
        p_profissional_id: input.profissionalId,
        p_texto_resposta: input.textoResposta,
        p_espaco_ids: input.espacoIds,
        p_aceitar_risco_duracao: input.aceitarRiscoDuracao,
      },
    );
    if (error) throw mapGestaoEscalaError(error);
    return DisponibilidadeRegistradaSchema.parse(data);
  }

  async listarAuditoria(usuario: Usuario, accessToken: string, query: AuditoriaGestaoQuery) {
    requireType(usuario, ['gestor_escala', 'admin']);
    return listarAuditoriaGestao(accessToken, query);
  }

  async confirmarRiscoSemanal(usuario: Usuario, accessToken: string, plantaoId: string) {
    requireType(usuario, ['familia', 'gestor_escala', 'admin']);
    const { data, error } = await supabaseAuth(accessToken).rpc('confirmar_risco_limite_semanal', {
      p_plantao_id: plantaoId,
    });
    if (error) throw mapGestaoEscalaError(error);
    const row = data as AceiteRiscoRow;
    return AceiteRiscoSemanalSchema.parse({
      plantaoId: row.plantao_id,
      quantidadeConfirmada: Number(row.quantidade_confirmada),
      semanaInicio: row.semana_inicio,
      confirmadoEm: row.confirmado_em,
    });
  }
}
