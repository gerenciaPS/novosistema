import {
  RegistroAuditoriaGestaoSchema,
  type AuditoriaGestaoQuery,
  type RegistroAuditoriaGestao,
} from '@quero-cuidar/shared';

import { supabaseAuth } from '../../config/supabase';
import { mapGestaoEscalaError } from './gestao-escala.errors';

interface AuditRow {
  id: string;
  plantao_id: string;
  acao: 'criado' | 'editado' | 'excluido';
  profissional_id: string | null;
  profissional_nome: string | null;
  pagador_id: string | null;
  pagador_nome: string | null;
  ator_id: string | null;
  ator_email: string | null;
  inicio_plantao: string | null;
  status_anterior: string | null;
  status_novo: string | null;
  criado_em: string;
}

export async function listarAuditoriaGestao(
  accessToken: string,
  query: AuditoriaGestaoQuery,
): Promise<RegistroAuditoriaGestao[]> {
  const { data, error } = await supabaseAuth(accessToken).rpc('listar_auditoria_gestao', {
    p_inicio: query.inicio,
    p_fim: query.fim,
    p_profissional_id: query.profissionalId ?? null,
    p_pagador_id: query.pagadorId ?? null,
    p_ator_id: query.atorId ?? null,
  });
  if (error) throw mapGestaoEscalaError(error);
  return ((data ?? []) as AuditRow[]).map((row) => RegistroAuditoriaGestaoSchema.parse({
    id: row.id,
    plantaoId: row.plantao_id,
    acao: row.acao,
    profissionalId: row.profissional_id,
    profissionalNome: row.profissional_nome,
    pagadorId: row.pagador_id,
    pagadorNome: row.pagador_nome,
    atorId: row.ator_id,
    atorEmail: row.ator_email,
    inicioPlantao: row.inicio_plantao,
    statusAnterior: row.status_anterior,
    statusNovo: row.status_novo,
    criadoEm: row.criado_em,
  }));
}
