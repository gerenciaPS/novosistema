/* eslint-disable complexity, max-lines */
import { randomUUID } from 'node:crypto';

import {
  AnexoEntrevistaSchema,
  EntrevistaAdmissaoDetalheSchema,
  EntrevistadorAdmissaoSchema,
  ERROR_CODES,
  ProfissionalEmpresaResumoSchema,
  type EntrevistaAdmissaoDetalhe,
  type EntrevistadorAdmissao,
  type ListarProfissionaisEmpresaQuery,
  type ProfissionalEmpresaResumo,
  type SalvarEntrevistaAdmissaoBody,
  type Usuario,
} from '@quero-cuidar/shared';

import { supabaseAuth } from '../../config/supabase';
import { AppError } from '../../shared/errors/app-error';
import type { AdmissoesServiceContract, ConfirmarUploadEntrevistaBody } from './admissoes.types';

interface EntrevistaRow {
  id: string;
  profissional_empresa_id: string | null;
  entrevistador_id: string;
  data_entrevista: string;
  situacao: 'rascunho' | 'finalizada';
  status_cadastro: SalvarEntrevistaAdmissaoBody['statusCadastro'];
  vinculo: SalvarEntrevistaAdmissaoBody['vinculo'];
  etapa_atual: number;
  versao: number;
  dados_profissional_rascunho: SalvarEntrevistaAdmissaoBody['profissional'];
  respostas: SalvarEntrevistaAdmissaoBody['respostas'];
  observacoes_gerais: string;
  parecer_final: SalvarEntrevistaAdmissaoBody['parecerFinal'];
  disponibilidade_informada: string;
  consentimento: boolean;
  consentimento_em: string | null;
  criado_em: string;
  atualizado_em: string;
  finalizado_em: string | null;
}

interface ProfissionalRow {
  dados_cadastrais: SalvarEntrevistaAdmissaoBody['profissional'];
}

interface ReferenciaRow {
  id: string;
  nome: string;
  telefone: string;
  tempo_na_casa: string;
}

interface AnexoRow {
  id: string;
  tipo: ConfirmarUploadEntrevistaBody['tipo'];
  storage_path: string;
  mime_type: string;
  tamanho_bytes: number;
  criado_em: string;
}

function admissionError(error?: { code?: string; message?: string }) {
  if (error?.code === '42501') {
    return new AppError(
      ERROR_CODES.ACESSO_NEGADO,
      'Somente administradores e supervisoras de enfermagem acessam admissoes.',
      403,
    );
  }
  if (error?.code === 'P0002') {
    return new AppError(ERROR_CODES.NAO_ENCONTRADO, 'Entrevista nao encontrada.', 404);
  }
  if (error?.code === '23505' || error?.message?.includes('cpf_profissional_existente')) {
    return new AppError(
      ERROR_CODES.CPF_JA_CADASTRADO,
      'Este CPF ja pertence a um profissional cadastrado.',
      409,
    );
  }
  if (error?.code === '40001') {
    return new AppError(
      ERROR_CODES.VALIDACAO_FALHOU,
      'A entrevista foi alterada em outra janela. Atualize a pagina antes de continuar.',
      409,
    );
  }
  if (error?.code === '22023') {
    return new AppError(ERROR_CODES.VALIDACAO_FALHOU, 'A entrevista esta incompleta.', 422);
  }
  return new AppError(
    ERROR_CODES.SERVICO_DADOS_INDISPONIVEL,
    'Nao foi possivel acessar o cadastro empresarial.',
    503,
  );
}

function requireAllowedRole(usuario: Usuario) {
  if (!['admin', 'gestor_escala'].includes(usuario.tipo)) {
    throw admissionError({ code: '42501' });
  }
}

function extensionForMime(mimeType: string) {
  if (mimeType === 'application/pdf') return 'pdf';
  if (mimeType === 'image/png') return 'png';
  if (mimeType === 'image/webp') return 'webp';
  return 'jpg';
}

export class AdmissoesService implements AdmissoesServiceContract {
  async verificarAcesso(usuario: Usuario, accessToken: string) {
    requireAllowedRole(usuario);
    const { data, error } = await supabaseAuth(accessToken).rpc('usuario_pode_gerir_admissoes');
    if (error || data !== true) throw admissionError(error ?? { code: '42501' });
    return { permitido: true as const };
  }

  async listarEntrevistadores(usuario: Usuario, accessToken: string) {
    await this.verificarAcesso(usuario, accessToken);
    const { data, error } = await supabaseAuth(accessToken).rpc('listar_entrevistadores_admissao');
    if (error) throw admissionError(error);
    return (data ?? []).map((row: unknown) =>
      EntrevistadorAdmissaoSchema.parse(row),
    ) as EntrevistadorAdmissao[];
  }

  async listarProfissionais(
    usuario: Usuario,
    accessToken: string,
    query: ListarProfissionaisEmpresaQuery,
  ) {
    await this.verificarAcesso(usuario, accessToken);
    const { data, error } = await supabaseAuth(accessToken).rpc(
      'listar_profissionais_empresa_admissao',
      {
        p_busca: query.busca,
        p_status: query.status ?? null,
        p_categoria: query.categoria ?? null,
        p_curso_cuidador: query.cursoCuidador ?? null,
        p_tecnico_enfermagem: query.tecnicoEnfermagem ?? null,
        p_habilitacao: query.habilitacao ?? null,
        p_turno_interesse: query.turnoInteresse ?? null,
      },
    );
    if (error) throw admissionError(error);
    const client = supabaseAuth(accessToken);
    return Promise.all((data ?? []).map(async (row: Record<string, unknown>) => {
      const fotoUrl = typeof row.foto_path === 'string'
        ? (await client.storage.from('entrevistas-admissao').createSignedUrl(row.foto_path, 900)).data?.signedUrl ?? null
        : null;
      return ProfissionalEmpresaResumoSchema.parse({
        id: row.id,
        nomeCompleto: row.nome_completo,
        cpf: row.cpf,
        celular: row.celular,
        categoria: row.categoria,
        status: row.status,
        vinculo: row.vinculo,
        cursoCuidador: row.curso_cuidador,
        tecnicoEnfermagem: row.tecnico_enfermagem,
        habilitacao: row.habilitacao,
        turnoInteresse: row.turno_interesse,
        possuiLogin: row.possui_login,
        entrevistaId: row.entrevista_id,
        entrevistaSituacao: row.entrevista_situacao,
        entrevistadorNome: row.entrevistador_nome,
        dataEntrevista: row.data_entrevista,
        fotoUrl,
        atualizadoEm: row.atualizado_em,
      });
    })) as Promise<ProfissionalEmpresaResumo[]>;
  }

  async obterEntrevista(
    usuario: Usuario,
    accessToken: string,
    entrevistaId: string,
  ): Promise<EntrevistaAdmissaoDetalhe> {
    await this.verificarAcesso(usuario, accessToken);
    const client = supabaseAuth(accessToken);
    const entrevistaQuery = await client
      .from('entrevistas_admissao')
      .select('*')
      .eq('id', entrevistaId)
      .maybeSingle();
    if (entrevistaQuery.error || !entrevistaQuery.data) {
      throw admissionError(entrevistaQuery.error ?? { code: 'P0002' });
    }
    const entrevista = entrevistaQuery.data as EntrevistaRow;
    const [profissionalQuery, sensiveisQuery, referenciasQuery, anexosQuery] = await Promise.all([
      entrevista.profissional_empresa_id
        ? client
            .from('profissionais_empresa')
            .select('dados_cadastrais')
            .eq('id', entrevista.profissional_empresa_id)
            .single()
        : Promise.resolve({ data: null, error: null }),
      client
        .from('entrevistas_admissao_sensiveis')
        .select('dados')
        .eq('entrevista_id', entrevistaId)
        .maybeSingle(),
      client
        .from('referencias_candidato')
        .select('id,nome,telefone,tempo_na_casa')
        .eq('entrevista_id', entrevistaId)
        .order('ordem'),
      client.from('anexos_entrevista').select('*').eq('entrevista_id', entrevistaId),
    ]);
    const queryError =
      profissionalQuery.error ?? sensiveisQuery.error ?? referenciasQuery.error ?? anexosQuery.error;
    if (queryError) throw admissionError(queryError);
    const anexos = await Promise.all(
      ((anexosQuery.data ?? []) as AnexoRow[]).map(async (anexo) => {
        const signed = await client.storage
          .from('entrevistas-admissao')
          .createSignedUrl(anexo.storage_path, 900);
        if (signed.error) throw admissionError(signed.error);
        return AnexoEntrevistaSchema.parse({
          id: anexo.id,
          tipo: anexo.tipo,
          mimeType: anexo.mime_type,
          tamanhoBytes: anexo.tamanho_bytes,
          criadoEm: anexo.criado_em,
          url: signed.data.signedUrl,
        });
      }),
    );
    const interviewerName = (await this.listarEntrevistadores(usuario, accessToken)).find(
      (item) => item.id === entrevista.entrevistador_id,
    )?.nome ?? entrevista.entrevistador_id;
    return EntrevistaAdmissaoDetalheSchema.parse({
      id: entrevista.id,
      profissionalId: entrevista.profissional_empresa_id,
      entrevistadorId: entrevista.entrevistador_id,
      entrevistadorNome: interviewerName,
      dataEntrevista: entrevista.data_entrevista,
      statusCadastro: entrevista.status_cadastro,
      vinculo: entrevista.vinculo,
      etapaAtual: entrevista.etapa_atual,
      versao: entrevista.versao,
      profissional:
        (profissionalQuery.data as ProfissionalRow | null)?.dados_cadastrais ??
        entrevista.dados_profissional_rascunho,
      respostas: entrevista.respostas,
      sensiveis: sensiveisQuery.data?.dados ?? {},
      referencias: ((referenciasQuery.data ?? []) as ReferenciaRow[]).map((item) => ({
        id: item.id,
        nome: item.nome,
        telefone: item.telefone,
        tempoNaCasa: item.tempo_na_casa,
      })),
      observacoesGerais: entrevista.observacoes_gerais,
      parecerFinal: entrevista.parecer_final,
      disponibilidadeInformada: entrevista.disponibilidade_informada,
      consentimento: entrevista.consentimento,
      consentimentoEm: entrevista.consentimento_em,
      situacao: entrevista.situacao,
      criadoEm: entrevista.criado_em,
      atualizadoEm: entrevista.atualizado_em,
      finalizadoEm: entrevista.finalizado_em,
      anexos,
    });
  }

  async salvarEntrevista(
    usuario: Usuario,
    accessToken: string,
    entrevistaId: string | null,
    input: SalvarEntrevistaAdmissaoBody,
    finalizar: boolean,
  ) {
    await this.verificarAcesso(usuario, accessToken);
    const { data, error } = await supabaseAuth(accessToken).rpc('salvar_entrevista_admissao', {
      p_entrevista_id: entrevistaId,
      p_payload: input,
      p_finalizar: finalizar,
    });
    if (error) throw admissionError(error);
    return { id: String(data) };
  }

  async solicitarUpload(
    usuario: Usuario,
    accessToken: string,
    entrevistaId: string,
    input: { tipo: ConfirmarUploadEntrevistaBody['tipo']; mimeType: string; tamanhoBytes: number },
  ) {
    await this.verificarAcesso(usuario, accessToken);
    await this.obterEntrevista(usuario, accessToken, entrevistaId);
    const path = `${usuario.id}/${entrevistaId}/${input.tipo}-${randomUUID()}.${extensionForMime(input.mimeType)}`;
    const { data, error } = await supabaseAuth(accessToken).storage
      .from('entrevistas-admissao')
      .createSignedUploadUrl(path);
    if (error) throw admissionError(error);
    return { path, token: data.token };
  }

  async confirmarUpload(
    usuario: Usuario,
    accessToken: string,
    entrevistaId: string,
    input: ConfirmarUploadEntrevistaBody,
  ) {
    await this.verificarAcesso(usuario, accessToken);
    if (!input.path.startsWith(`${usuario.id}/${entrevistaId}/`)) {
      throw new AppError(ERROR_CODES.VALIDACAO_FALHOU, 'Arquivo de entrevista invalido.', 422);
    }
    const client = supabaseAuth(accessToken);
    const { data: objects, error: listError } = await client.storage
      .from('entrevistas-admissao')
      .list(`${usuario.id}/${entrevistaId}`, { search: input.path.split('/').at(-1) });
    if (listError || !objects?.some((item) => input.path.endsWith(`/${item.name}`))) {
      throw new AppError(ERROR_CODES.ARQUIVO_NAO_ENCONTRADO, 'Arquivo nao encontrado.', 404);
    }
    const { data, error } = await client
      .from('anexos_entrevista')
      .insert({
        entrevista_id: entrevistaId,
        tipo: input.tipo,
        storage_path: input.path,
        mime_type: input.mimeType,
        tamanho_bytes: input.tamanhoBytes,
        criado_por: usuario.id,
      })
      .select('id')
      .single();
    if (error) throw admissionError(error);
    if (input.tipo === 'foto_perfil') {
      const interview = await client
        .from('entrevistas_admissao')
        .select('profissional_empresa_id')
        .eq('id', entrevistaId)
        .maybeSingle();
      const professionalId = interview.data?.profissional_empresa_id as string | null | undefined;
      if (professionalId) {
        const updated = await client
          .from('profissionais_empresa')
          .update({ foto_path: input.path, atualizado_por: usuario.id })
          .eq('id', professionalId);
        if (updated.error) throw admissionError(updated.error);
      }
    }
    return { id: data.id as string };
  }
}
