/* eslint-disable max-lines -- Notification preferences, channels and external access share one route service. */
import { randomBytes } from 'node:crypto';

import {
  AcessoExternoSchema,
  ContatoExternoSchema,
  ConviteAcessoExternoSchema,
  ERROR_CODES,
  NotificacaoSchema,
  PreferenciasNotificacaoSchema,
  SessaoAcessoExternoSchema,
  type AcessoExternoCredenciaisBody,
  type AtualizarPreferenciasNotificacao,
  type CriarAcessoExternoBody,
  type CriarContatoExternoBody,
  type OrientacaoExternaBody,
  type Usuario,
  type WebPushSubscriptionBody,
} from '@quero-cuidar/shared';

import { env } from '../../config/env';
import { createSupabaseAuthClient, supabaseAuth } from '../../config/supabase';
import { AppError } from '../../shared/errors/app-error';
import type { NotificacoesServiceContract } from './notificacoes.types';

interface NotificacaoRow {
  id: string;
  tipo: string;
  titulo: string;
  mensagem: string;
  canal: string;
  plantao_id: string | null;
  payload: Record<string, unknown> | null;
  lida_em: string | null;
  criado_em: string;
}
interface PreferenciaRow {
  push: boolean;
  email: boolean;
  whatsapp: boolean;
  resumo_diario_email: boolean;
  horario_resumo: number;
  tipos_silenciados: string[] | null;
}
interface ContatoRow {
  id: string;
  nome: string;
  telefone: string;
  parentesco: string | null;
  receber_checkin: boolean;
  receber_intercorrencia: boolean;
  criado_em: string;
}
interface AcessoRow {
  id: string;
  paciente_id: string;
  nome: string;
  email: string;
  especialidade: string;
  permissao: string;
  expira_em: string;
  revogado_em: string | null;
  ultimo_acesso_em: string | null;
  criado_em: string;
}

function dadosIndisponiveis() {
  return new AppError(
    ERROR_CODES.SERVICO_DADOS_INDISPONIVEL,
    'Nao foi possivel acessar as notificacoes.',
    503,
  );
}
function exigirFamilia(usuario: Usuario) {
  if (usuario.tipo !== 'familia')
    throw new AppError(ERROR_CODES.ACESSO_NEGADO, 'Recurso exclusivo da familia.', 403);
}
function mapNotificacao(row: NotificacaoRow) {
  return NotificacaoSchema.parse({
    id: row.id,
    tipo: row.tipo,
    titulo: row.titulo,
    mensagem: row.mensagem,
    canal: row.canal,
    plantaoId: row.plantao_id,
    payload: row.payload ?? {},
    lidaEm: row.lida_em,
    criadaEm: row.criado_em,
  });
}
function mapPreferencia(row?: PreferenciaRow | null) {
  if (!row) {
    return PreferenciasNotificacaoSchema.parse({
      push: true,
      email: true,
      whatsapp: false,
      resumoDiarioEmail: false,
      horarioResumo: 8,
      tiposSilenciados: [],
    });
  }
  return PreferenciasNotificacaoSchema.parse({
    push: row.push,
    email: row.email,
    whatsapp: row.whatsapp,
    resumoDiarioEmail: row.resumo_diario_email,
    horarioResumo: row.horario_resumo,
    tiposSilenciados: row.tipos_silenciados ?? [],
  });
}
function mapContato(row: ContatoRow) {
  return ContatoExternoSchema.parse({
    id: row.id,
    nome: row.nome,
    telefone: row.telefone,
    parentesco: row.parentesco ?? '',
    receberCheckin: row.receber_checkin,
    receberIntercorrencia: row.receber_intercorrencia,
    criadoEm: row.criado_em,
  });
}
function mapAcesso(row: AcessoRow) {
  return AcessoExternoSchema.parse({
    id: row.id,
    pacienteId: row.paciente_id,
    nome: row.nome,
    email: row.email,
    especialidade: row.especialidade,
    permissao: row.permissao,
    expiraEm: row.expira_em,
    revogadoEm: row.revogado_em,
    ultimoAcessoEm: row.ultimo_acesso_em,
    criadoEm: row.criado_em,
  });
}

const SELECT_NOTIFICACAO = 'id,tipo,titulo,mensagem,canal,plantao_id,payload,lida_em,criado_em';
const SELECT_CONTATO =
  'id,nome,telefone,parentesco,receber_checkin,receber_intercorrencia,criado_em';
const SELECT_ACESSO =
  'id,paciente_id,nome,email,especialidade,permissao,expira_em,revogado_em,ultimo_acesso_em,criado_em';

export class NotificacoesService implements NotificacoesServiceContract {
  private client(accessToken: string) {
    return supabaseAuth(accessToken);
  }

  async listar(_usuario: Usuario, accessToken: string, lida?: boolean) {
    let query = this.client(accessToken)
      .from('notificacoes')
      .select(SELECT_NOTIFICACAO)
      .eq('canal', 'plataforma')
      .order('criado_em', { ascending: false })
      .limit(100);
    if (lida === true) query = query.not('lida_em', 'is', null);
    if (lida === false) query = query.is('lida_em', null);
    const { data, error } = await query.returns<NotificacaoRow[]>();
    if (error) throw dadosIndisponiveis();
    return (data ?? []).map(mapNotificacao);
  }

  async marcarLida(_usuario: Usuario, accessToken: string, id: string) {
    const { data, error } = await this.client(accessToken)
      .from('notificacoes')
      .update({ lida_em: new Date().toISOString() })
      .eq('id', id)
      .select('id')
      .maybeSingle<{ id: string }>();
    if (error) throw dadosIndisponiveis();
    if (!data)
      throw new AppError(
        ERROR_CODES.NOTIFICACAO_NAO_ENCONTRADA,
        'Notificacao nao encontrada.',
        404,
      );
  }

  async marcarTodasLidas(_usuario: Usuario, accessToken: string) {
    const { error } = await this.client(accessToken)
      .from('notificacoes')
      .update({ lida_em: new Date().toISOString() })
      .is('lida_em', null);
    if (error) throw dadosIndisponiveis();
  }

  async obterPreferencias(_usuario: Usuario, accessToken: string) {
    const { data, error } = await this.client(accessToken)
      .from('preferencias_notificacao')
      .select('push,email,whatsapp,resumo_diario_email,horario_resumo,tipos_silenciados')
      .maybeSingle<PreferenciaRow>();
    if (error) throw dadosIndisponiveis();
    return mapPreferencia(data);
  }

  async atualizarPreferencias(
    usuario: Usuario,
    accessToken: string,
    input: AtualizarPreferenciasNotificacao,
  ) {
    const { data, error } = await this.client(accessToken)
      .from('preferencias_notificacao')
      .upsert({
        usuario_id: usuario.id,
        push: input.push,
        email: input.email,
        whatsapp: input.whatsapp,
        resumo_diario_email: input.resumoDiarioEmail,
        horario_resumo: input.horarioResumo,
        tipos_silenciados: input.tiposSilenciados,
        atualizado_em: new Date().toISOString(),
      })
      .select('push,email,whatsapp,resumo_diario_email,horario_resumo,tipos_silenciados')
      .single<PreferenciaRow>();
    if (error || !data) throw dadosIndisponiveis();
    return mapPreferencia(data);
  }

  async listarContatos(usuario: Usuario, accessToken: string) {
    exigirFamilia(usuario);
    const { data, error } = await this.client(accessToken)
      .from('contatos_externos_familia')
      .select(SELECT_CONTATO)
      .order('criado_em', { ascending: false })
      .returns<ContatoRow[]>();
    if (error) throw dadosIndisponiveis();
    return (data ?? []).map(mapContato);
  }

  async criarContato(usuario: Usuario, accessToken: string, input: CriarContatoExternoBody) {
    exigirFamilia(usuario);
    const { data, error } = await this.client(accessToken)
      .from('contatos_externos_familia')
      .insert({
        familia_id: usuario.id,
        nome: input.nome,
        telefone: input.telefone,
        parentesco: input.parentesco || null,
        receber_checkin: input.receberCheckin,
        receber_intercorrencia: input.receberIntercorrencia,
      })
      .select(SELECT_CONTATO)
      .single<ContatoRow>();
    if (error?.code === 'P0003')
      throw new AppError(ERROR_CODES.CONTATO_EXTERNO_LIMITE, 'Limite de 5 contatos atingido.', 409);
    if (error || !data) throw dadosIndisponiveis();
    return mapContato(data);
  }

  async excluirContato(usuario: Usuario, accessToken: string, id: string) {
    exigirFamilia(usuario);
    const { data, error } = await this.client(accessToken)
      .from('contatos_externos_familia')
      .delete()
      .eq('id', id)
      .select('id')
      .maybeSingle<{ id: string }>();
    if (error) throw dadosIndisponiveis();
    if (!data) throw new AppError(ERROR_CODES.NAO_ENCONTRADO, 'Contato nao encontrado.', 404);
  }

  async inscreverPush(usuario: Usuario, accessToken: string, input: WebPushSubscriptionBody) {
    const { data, error } = await this.client(accessToken)
      .from('assinaturas_web_push')
      .upsert(
        {
          usuario_id: usuario.id,
          endpoint: input.endpoint,
          p256dh: input.keys.p256dh,
          auth: input.keys.auth,
          expira_em: input.expirationTime ? new Date(input.expirationTime).toISOString() : null,
        },
        { onConflict: 'endpoint' },
      )
      .select('id')
      .single<{ id: string }>();
    if (error || !data) throw dadosIndisponiveis();
    return data;
  }

  async listarAcessos(usuario: Usuario, accessToken: string) {
    exigirFamilia(usuario);
    const { data, error } = await this.client(accessToken)
      .from('acessos_externos_prontuario')
      .select(SELECT_ACESSO)
      .order('criado_em', { ascending: false })
      .returns<AcessoRow[]>();
    if (error) throw dadosIndisponiveis();
    return (data ?? []).map(mapAcesso);
  }

  async criarAcesso(usuario: Usuario, accessToken: string, input: CriarAcessoExternoBody) {
    exigirFamilia(usuario);
    const token = randomBytes(32).toString('base64url');
    const senhaTemporaria = randomBytes(9).toString('base64url');
    const { data, error } = await this.client(accessToken).rpc('criar_acesso_externo_prontuario', {
      p_paciente_id: input.pacienteId,
      p_nome: input.nome,
      p_email: input.email,
      p_especialidade: input.especialidade,
      p_permissao: input.permissao,
      p_expira_em: input.expiraEm,
      p_token: token,
      p_senha: senhaTemporaria,
    });
    if (error || typeof data !== 'string') throw dadosIndisponiveis();
    return ConviteAcessoExternoSchema.parse({
      id: data,
      link: `${env.FRONTEND_URL}/acesso-externo?token=${encodeURIComponent(token)}`,
      senhaTemporaria,
    });
  }

  async revogarAcesso(usuario: Usuario, accessToken: string, id: string) {
    exigirFamilia(usuario);
    const { data, error } = await this.client(accessToken)
      .from('acessos_externos_prontuario')
      .update({ revogado_em: new Date().toISOString() })
      .eq('id', id)
      .select('id')
      .maybeSingle<{ id: string }>();
    if (error) throw dadosIndisponiveis();
    if (!data) throw new AppError(ERROR_CODES.NAO_ENCONTRADO, 'Acesso nao encontrado.', 404);
  }

  async acessarExterno(input: AcessoExternoCredenciaisBody) {
    const { data, error } = await createSupabaseAuthClient().rpc('acessar_prontuario_externo', {
      p_token: input.token,
      p_senha: input.senha,
    });
    if (error)
      throw new AppError(
        ERROR_CODES.ACESSO_EXTERNO_INVALIDO,
        'Link, senha ou prazo de acesso invalido.',
        401,
      );
    return SessaoAcessoExternoSchema.parse(data);
  }

  async orientarExterno(input: OrientacaoExternaBody) {
    const { data, error } = await createSupabaseAuthClient().rpc('registrar_orientacao_externa', {
      p_token: input.token,
      p_senha: input.senha,
      p_prontuario_id: input.prontuarioId,
      p_orientacao: input.orientacao,
    });
    if (error || typeof data !== 'string')
      throw new AppError(
        ERROR_CODES.ACESSO_EXTERNO_INVALIDO,
        'Acesso sem permissao para registrar orientacoes.',
        403,
      );
    return { id: data };
  }
}
