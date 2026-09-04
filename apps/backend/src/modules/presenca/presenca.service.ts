/* eslint-disable max-lines */
import { randomBytes, scryptSync } from 'node:crypto';

import {
  ERROR_CODES,
  EventoPresencaSchema,
  JANELA_CHECKIN_ANTES_MINUTOS,
  JANELA_CHECKIN_DEPOIS_MINUTOS,
  JANELA_CHECKOUT_ANTES_MINUTOS,
  JANELA_CHECKOUT_DEPOIS_MINUTOS,
  ProntuarioMinimoSchema,
  RAIO_CHECKIN_METROS,
  SolicitacaoPresencaExcepcionalSchema,
  UploadPresencaTicketSchema,
  type AtualizarProntuarioMinimoBody,
  type ProntuarioMinimo,
  type RegistrarCheckoutBody,
  type RegistrarPresencaBody,
  type SolicitarCheckoutExcepcionalBody,
  type SolicitarPresencaExcepcionalBody,
  type SolicitarUploadPresencaBody,
  type SolicitacaoPresencaExcepcional,
  type TipoEventoPresenca,
  type TipoPresenca,
  type Usuario,
} from '@quero-cuidar/shared';

import { supabaseAuth } from '../../config/supabase';
import { logger } from '../../config/logger';
import { AppError } from '../../shared/errors/app-error';
import type { JanelaPresenca, PresencaServiceContract } from './presenca.types';

type AuthClient = ReturnType<typeof supabaseAuth>;

interface PlantaoPresencaRow {
  id: string;
  familia_id: string;
  paciente_id: string;
  profissional_id: string | null;
  status: string;
  inicio: string;
  fim: string;
  latitude: number;
  longitude: number;
}

interface EventoPresencaRow {
  id: string;
  plantao_id: string;
  profissional_id: string;
  tipo: TipoEventoPresenca;
  foto_url: string;
  latitude: number;
  longitude: number;
  distancia_metros: number;
  precisao_metros: number | null;
  registrado_em: string;
  aprovado_por_familia_id: string | null;
  motivo_excepcional: string | null;
}

interface SolicitacaoPresencaRow {
  id: string;
  plantao_id: string;
  profissional_id: string;
  tipo: TipoPresenca;
  motivo: string;
  foto_url: string;
  latitude: number;
  longitude: number;
  distancia_metros: number;
  precisao_metros: number | null;
  dispositivo_info: Record<string, unknown>;
  assinatura_hash: string | null;
  status: SolicitacaoPresencaExcepcional['status'];
  solicitado_em: string;
  lembrete_em: string;
  expira_em: string;
  lembrete_enviado_em: string | null;
  respondido_em: string | null;
  respondido_por: string | null;
}

interface ProntuarioMinimoRow {
  id: string;
  plantao_id: string;
  paciente_id: string;
  profissional_id: string;
  status: ProntuarioMinimo['status'];
  descricao_cuidado: string;
  intercorrencias: string;
  tarefas_executadas: boolean;
  completo: boolean;
  assinatura_hash: string | null;
  criado_em: string;
  atualizado_em: string;
  finalizado_em: string | null;
}

const MINUTO_MS = 60_000;

export function calcularDistanciaMetros(
  latitudeOrigem: number,
  longitudeOrigem: number,
  latitudeDestino: number,
  longitudeDestino: number,
) {
  const raioTerraMetros = 6_371_000;
  const radianos = (valor: number) => (valor * Math.PI) / 180;
  const diferencaLatitude = radianos(latitudeDestino - latitudeOrigem);
  const diferencaLongitude = radianos(longitudeDestino - longitudeOrigem);
  const a =
    Math.sin(diferencaLatitude / 2) ** 2 +
    Math.cos(radianos(latitudeOrigem)) *
      Math.cos(radianos(latitudeDestino)) *
      Math.sin(diferencaLongitude / 2) ** 2;
  return 2 * raioTerraMetros * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function avaliarJanelaPresenca(
  tipo: TipoPresenca,
  inicio: string,
  fim: string,
  agora: Date = new Date(),
): JanelaPresenca {
  const referencia = new Date(tipo === 'checkin' ? inicio : fim).getTime();
  const antes = tipo === 'checkin' ? JANELA_CHECKIN_ANTES_MINUTOS : JANELA_CHECKOUT_ANTES_MINUTOS;
  const depois =
    tipo === 'checkin' ? JANELA_CHECKIN_DEPOIS_MINUTOS : JANELA_CHECKOUT_DEPOIS_MINUTOS;
  const abreEm = new Date(referencia - antes * MINUTO_MS);
  const fechaEm = new Date(referencia + depois * MINUTO_MS);
  return {
    tipo,
    abreEm,
    fechaEm,
    dentroDaJanela: agora.getTime() >= abreEm.getTime() && agora.getTime() <= fechaEm.getTime(),
  };
}

function mapEvento(row: EventoPresencaRow) {
  return EventoPresencaSchema.parse({
    id: row.id,
    plantaoId: row.plantao_id,
    profissionalId: row.profissional_id,
    tipo: row.tipo,
    fotoPath: row.foto_url,
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    distanciaMetros: Number(row.distancia_metros),
    precisaoMetros: row.precisao_metros === null ? null : Number(row.precisao_metros),
    registradoEm: row.registrado_em,
    aprovadoPorFamiliaId: row.aprovado_por_familia_id,
    motivoExcepcional: row.motivo_excepcional,
  });
}

function mapSolicitacao(row: SolicitacaoPresencaRow) {
  return SolicitacaoPresencaExcepcionalSchema.parse({
    id: row.id,
    plantaoId: row.plantao_id,
    profissionalId: row.profissional_id,
    tipo: row.tipo,
    motivo: row.motivo,
    fotoPath: row.foto_url,
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    distanciaMetros: Number(row.distancia_metros),
    precisaoMetros: row.precisao_metros === null ? null : Number(row.precisao_metros),
    status: row.status,
    solicitadoEm: row.solicitado_em,
    lembreteEm: row.lembrete_em,
    expiraEm: row.expira_em,
    lembreteEnviadoEm: row.lembrete_enviado_em,
    respondidoEm: row.respondido_em,
    respondidoPor: row.respondido_por,
  });
}

function mapProntuario(row: ProntuarioMinimoRow) {
  return ProntuarioMinimoSchema.parse({
    id: row.id,
    plantaoId: row.plantao_id,
    pacienteId: row.paciente_id,
    profissionalId: row.profissional_id,
    status: row.status,
    descricaoCuidado: row.descricao_cuidado,
    intercorrencias: row.intercorrencias,
    tarefasExecutadas: row.tarefas_executadas,
    criadoEm: row.criado_em,
    atualizadoEm: row.atualizado_em,
    finalizadoEm: row.finalizado_em,
  });
}

function requireProfessional(usuario: Usuario) {
  if (!['cuidador', 'tecnico', 'enfermeiro'].includes(usuario.tipo)) {
    throw new AppError(
      ERROR_CODES.ACESSO_NEGADO,
      'Somente o profissional alocado pode registrar presenca.',
      403,
    );
  }
}

function dataError() {
  return new AppError(
    ERROR_CODES.SERVICO_DADOS_INDISPONIVEL,
    'Nao foi possivel acessar os dados de presenca.',
    503,
  );
}

function notFound() {
  return new AppError(ERROR_CODES.PLANTAO_NAO_ENCONTRADO, 'Plantao nao encontrado.', 404);
}

function hashPin(pin: string) {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(pin, salt, 32).toString('hex');
  return `scrypt$${salt}$${hash}`;
}

function prontuarioEstaCompleto(prontuario: ProntuarioMinimoRow) {
  return (
    prontuario.descricao_cuidado.trim().length >= 10 &&
    prontuario.tarefas_executadas &&
    prontuario.completo
  );
}

export class PresencaService implements PresencaServiceContract {
  constructor(private readonly now: () => Date = () => new Date()) {}

  private async buscarPlantao(client: AuthClient, plantaoId: string) {
    const { data, error } = await client
      .rpc('meu_plantao_presenca', { p_plantao_id: plantaoId })
      .maybeSingle<PlantaoPresencaRow>();
    if (error) throw dataError();
    if (!data) throw notFound();
    return data;
  }

  private ensureParticipante(usuario: Usuario, plantao: PlantaoPresencaRow) {
    if (usuario.id !== plantao.familia_id && usuario.id !== plantao.profissional_id) {
      throw notFound();
    }
  }

  private ensureProfissionalAlocado(usuario: Usuario, plantao: PlantaoPresencaRow) {
    requireProfessional(usuario);
    if (plantao.profissional_id !== usuario.id) throw notFound();
  }

  private validarStatus(plantao: PlantaoPresencaRow, tipo: TipoPresenca) {
    const esperado = tipo === 'checkin' ? 'agendado' : 'em_andamento';
    if (plantao.status !== esperado) {
      throw new AppError(
        ERROR_CODES.PLANTAO_TRANSICAO_INVALIDA,
        tipo === 'checkin'
          ? 'O check-in exige um plantao agendado.'
          : 'O check-out exige um plantao em andamento.',
        409,
      );
    }
  }

  private validarDistancia(plantao: PlantaoPresencaRow, input: RegistrarPresencaBody) {
    const distancia = calcularDistanciaMetros(
      input.latitude,
      input.longitude,
      Number(plantao.latitude),
      Number(plantao.longitude),
    );
    if (distancia > RAIO_CHECKIN_METROS) {
      throw new AppError(
        ERROR_CODES.PRESENCA_FORA_DO_RAIO,
        `Voce esta a ${Math.round(distancia)} m do local. O limite e ${RAIO_CHECKIN_METROS} m.`,
        409,
      );
    }
    return Math.round(distancia * 100) / 100;
  }

  private async validarFoto(client: AuthClient, usuario: Usuario, plantaoId: string, path: string) {
    const prefixo = `${usuario.id}/${plantaoId}/`;
    if (!path.startsWith(prefixo)) {
      throw new AppError(ERROR_CODES.ACESSO_NEGADO, 'Esta foto nao pertence a sua conta.', 403);
    }
    const partes = path.split('/');
    const arquivo = partes.at(-1);
    const diretorio = partes.slice(0, -1).join('/');
    const { data, error } = await client.storage
      .from('checkins')
      .list(diretorio, { search: arquivo, limit: 1 });
    if (error) throw dataError();
    if (!data?.some((item) => item.name === arquivo)) {
      throw new AppError(
        ERROR_CODES.ARQUIVO_NAO_ENCONTRADO,
        'A foto ao vivo nao foi encontrada. Capture novamente.',
        409,
      );
    }
  }

  private async auditar(client: AuthClient, plantaoId: string, acao: string, detalhes = {}) {
    const { error } = await client.rpc('registrar_auxiliar_presenca', {
      p_plantao_id: plantaoId,
      p_acao: acao,
      p_detalhes: detalhes,
    });
    if (error) throw dataError();
  }

  async solicitarUpload(
    usuario: Usuario,
    accessToken: string,
    plantaoId: string,
    input: SolicitarUploadPresencaBody,
  ) {
    const client = supabaseAuth(accessToken);
    const plantao = await this.buscarPlantao(client, plantaoId);
    this.ensureProfissionalAlocado(usuario, plantao);
    this.validarStatus(plantao, input.tipo);
    const extensao =
      input.mimeType === 'image/png' ? 'png' : input.mimeType === 'image/webp' ? 'webp' : 'jpg';
    const path = `${usuario.id}/${plantaoId}/${input.tipo}/${crypto.randomUUID()}.${extensao}`;
    const { data, error } = await client.storage.from('checkins').createSignedUploadUrl(path);
    if (error) throw dataError();
    return UploadPresencaTicketSchema.parse({ bucket: 'checkins', path, token: data.token });
  }

  private async efetivarCheckin(
    client: AuthClient,
    plantao: PlantaoPresencaRow,
    input: RegistrarPresencaBody,
    distanciaMetros: number,
  ) {
    const { data, error } = await client
      .rpc('efetivar_meu_checkin_presenca', {
        p_plantao_id: plantao.id,
        p_tipo: 'checkin',
        p_foto_url: input.fotoPath,
        p_latitude: input.latitude,
        p_longitude: input.longitude,
        p_distancia_metros: distanciaMetros,
        p_precisao_metros: input.precisaoMetros ?? null,
        p_dispositivo_info: input.dispositivoInfo,
      })
      .single<EventoPresencaRow>();
    if (error?.code === '23505') {
      throw new AppError(
        ERROR_CODES.PRESENCA_JA_REGISTRADA,
        'O check-in ja foi registrado para este plantao.',
        409,
      );
    }
    if (error || !data) throw dataError();
    return mapEvento(data);
  }

  async registrarCheckin(
    usuario: Usuario,
    accessToken: string,
    plantaoId: string,
    input: RegistrarPresencaBody,
  ) {
    const client = supabaseAuth(accessToken);
    const plantao = await this.buscarPlantao(client, plantaoId);
    this.ensureProfissionalAlocado(usuario, plantao);
    this.validarStatus(plantao, 'checkin');
    const janela = avaliarJanelaPresenca('checkin', plantao.inicio, plantao.fim, this.now());
    if (!janela.dentroDaJanela) {
      throw new AppError(
        ERROR_CODES.PRESENCA_FORA_DA_JANELA,
        'Check-in fora da janela. Envie uma solicitacao excepcional para a familia.',
        409,
      );
    }
    const distancia = this.validarDistancia(plantao, input);
    await this.validarFoto(client, usuario, plantaoId, input.fotoPath);
    return this.efetivarCheckin(client, plantao, input, distancia);
  }

  private async buscarProntuarioRow(client: AuthClient, plantaoId: string) {
    const { data, error } = await client
      .from('prontuarios_minimos')
      .select('*')
      .eq('plantao_id', plantaoId)
      .maybeSingle<ProntuarioMinimoRow>();
    if (error) throw dataError();
    if (!data) {
      throw new AppError(
        ERROR_CODES.PRONTUARIO_INDISPONIVEL,
        'O prontuario so fica disponivel depois do check-in.',
        409,
      );
    }
    return data;
  }

  private async efetivarCheckout(
    client: AuthClient,
    plantao: PlantaoPresencaRow,
    input: RegistrarPresencaBody,
    distanciaMetros: number,
    assinaturaHash: string,
  ) {
    const prontuario = await this.buscarProntuarioRow(client, plantao.id);
    if (!prontuarioEstaCompleto(prontuario)) {
      throw new AppError(
        ERROR_CODES.PRONTUARIO_PENDENTE,
        'Complete os campos obrigatorios do prontuario antes do check-out.',
        409,
      );
    }
    const finalizadoEm = this.now().toISOString();
    const { data, error } = await client
      .rpc('efetivar_meu_checkout_presenca', {
        p_plantao_id: plantao.id,
        p_tipo: 'checkout',
        p_foto_url: input.fotoPath,
        p_latitude: input.latitude,
        p_longitude: input.longitude,
        p_distancia_metros: distanciaMetros,
        p_precisao_metros: input.precisaoMetros ?? null,
        p_dispositivo_info: input.dispositivoInfo,
        p_assinatura_hash: assinaturaHash,
        p_finalizado_em: finalizadoEm,
      })
      .single<EventoPresencaRow>();
    if (error?.code === '23505') {
      throw new AppError(
        ERROR_CODES.PRESENCA_JA_REGISTRADA,
        'O check-out ja foi registrado para este plantao.',
        409,
      );
    }
    if (error || !data) throw dataError();
    return mapEvento(data);
  }

  async registrarCheckout(
    usuario: Usuario,
    accessToken: string,
    plantaoId: string,
    input: RegistrarCheckoutBody,
  ) {
    const client = supabaseAuth(accessToken);
    const plantao = await this.buscarPlantao(client, plantaoId);
    this.ensureProfissionalAlocado(usuario, plantao);
    this.validarStatus(plantao, 'checkout');
    const janela = avaliarJanelaPresenca('checkout', plantao.inicio, plantao.fim, this.now());
    if (!janela.dentroDaJanela) {
      throw new AppError(
        ERROR_CODES.PRESENCA_FORA_DA_JANELA,
        'Check-out fora da janela. Envie uma solicitacao excepcional para a familia.',
        409,
      );
    }
    const distancia = this.validarDistancia(plantao, input);
    await this.validarFoto(client, usuario, plantaoId, input.fotoPath);
    return this.efetivarCheckout(client, plantao, input, distancia, hashPin(input.assinaturaPin));
  }

  // A solicitacao valida janela, raio, foto, prontuario e persistencia atomica.
  // eslint-disable-next-line complexity
  private async criarSolicitacao(
    client: AuthClient,
    usuario: Usuario,
    plantao: PlantaoPresencaRow,
    tipo: TipoPresenca,
    input: SolicitarPresencaExcepcionalBody,
    assinaturaHash: string | null,
  ) {
    this.validarStatus(plantao, tipo);
    const janela = avaliarJanelaPresenca(tipo, plantao.inicio, plantao.fim, this.now());
    if (janela.dentroDaJanela) {
      throw new AppError(
        ERROR_CODES.SOLICITACAO_PRESENCA_INVALIDA,
        `A janela de ${tipo === 'checkin' ? 'check-in' : 'check-out'} esta aberta. Registre normalmente.`,
        409,
      );
    }
    const distancia = this.validarDistancia(plantao, input);
    await this.validarFoto(client, usuario, plantao.id, input.fotoPath);
    if (tipo === 'checkout') {
      const prontuario = await this.buscarProntuarioRow(client, plantao.id);
      if (!prontuarioEstaCompleto(prontuario)) {
        throw new AppError(
          ERROR_CODES.PRONTUARIO_PENDENTE,
          'Complete os campos obrigatorios do prontuario antes do check-out excepcional.',
          409,
        );
      }
    }
    const { data, error } = await client
      .rpc('criar_minha_solicitacao_presenca', {
        p_plantao_id: plantao.id,
        p_tipo: tipo,
        p_motivo: input.motivo,
        p_foto_url: input.fotoPath,
        p_latitude: input.latitude,
        p_longitude: input.longitude,
        p_distancia_metros: distancia,
        p_precisao_metros: input.precisaoMetros ?? null,
        p_dispositivo_info: input.dispositivoInfo,
        p_assinatura_hash: assinaturaHash,
      })
      .single<SolicitacaoPresencaRow>();
    if (error?.code === '23505') {
      throw new AppError(
        ERROR_CODES.SOLICITACAO_PRESENCA_INVALIDA,
        'Ja existe uma solicitacao pendente para este plantao.',
        409,
      );
    }
    if (error) {
      logger.warn(
        { code: error.code, message: error.message },
        'Falha ao criar solicitacao excepcional de presenca',
      );
    }
    if (error?.code === 'P0001' || error?.code === '42501') {
      throw new AppError(
        ERROR_CODES.SOLICITACAO_PRESENCA_INVALIDA,
        'Nao foi possivel criar a solicitacao excepcional.',
        409,
      );
    }
    if (error || !data) throw dataError();
    return mapSolicitacao(data);
  }

  async solicitarExcecao(
    usuario: Usuario,
    accessToken: string,
    plantaoId: string,
    _tipo: 'checkin',
    input: SolicitarPresencaExcepcionalBody,
  ) {
    const client = supabaseAuth(accessToken);
    const plantao = await this.buscarPlantao(client, plantaoId);
    this.ensureProfissionalAlocado(usuario, plantao);
    return this.criarSolicitacao(client, usuario, plantao, 'checkin', input, null);
  }

  async solicitarExcecaoCheckout(
    usuario: Usuario,
    accessToken: string,
    plantaoId: string,
    _tipo: 'checkout',
    input: SolicitarCheckoutExcepcionalBody,
  ) {
    const client = supabaseAuth(accessToken);
    const plantao = await this.buscarPlantao(client, plantaoId);
    this.ensureProfissionalAlocado(usuario, plantao);
    return this.criarSolicitacao(
      client,
      usuario,
      plantao,
      'checkout',
      input,
      hashPin(input.assinaturaPin),
    );
  }

  async listarEventos(usuario: Usuario, accessToken: string, plantaoId: string) {
    const client = supabaseAuth(accessToken);
    const plantao = await this.buscarPlantao(client, plantaoId);
    this.ensureParticipante(usuario, plantao);
    const { data, error } = await client
      .from('eventos_presenca')
      .select('*')
      .eq('plantao_id', plantaoId)
      .order('registrado_em', { ascending: true })
      .returns<EventoPresencaRow[]>();
    if (error) throw dataError();
    return (data ?? []).map(mapEvento);
  }

  async listarSolicitacoes(usuario: Usuario, accessToken: string, plantaoId: string) {
    const client = supabaseAuth(accessToken);
    const plantao = await this.buscarPlantao(client, plantaoId);
    this.ensureParticipante(usuario, plantao);
    const { data, error } = await client
      .from('solicitacoes_checkin_excepcional')
      .select('*')
      .eq('plantao_id', plantaoId)
      .order('solicitado_em', { ascending: false })
      .returns<SolicitacaoPresencaRow[]>();
    if (error) throw dataError();
    return (data ?? []).map(mapSolicitacao);
  }

  async responderSolicitacao(
    usuario: Usuario,
    accessToken: string,
    solicitacaoId: string,
    aprovar: boolean,
  ) {
    if (usuario.tipo !== 'familia') {
      throw new AppError(ERROR_CODES.ACESSO_NEGADO, 'Somente a familia pode responder.', 403);
    }
    const client = supabaseAuth(accessToken);
    const { data, error } = await client
      .rpc('responder_minha_solicitacao_presenca', {
        p_solicitacao_id: solicitacaoId,
        p_aprovar: aprovar,
        p_respondido_em: this.now().toISOString(),
      })
      .single<SolicitacaoPresencaRow>();
    if (error?.code === 'P0002') {
      throw new AppError(
        ERROR_CODES.SOLICITACAO_PRESENCA_NAO_ENCONTRADA,
        'Solicitacao nao encontrada.',
        404,
      );
    }
    if (error?.code === 'P0001' || error?.code === '23505') {
      throw new AppError(
        ERROR_CODES.SOLICITACAO_PRESENCA_INVALIDA,
        'Nao foi possivel efetivar esta solicitacao de presenca.',
        409,
      );
    }
    if (error || !data) throw dataError();
    return mapSolicitacao(data);
  }

  async buscarProntuario(usuario: Usuario, accessToken: string, plantaoId: string) {
    const client = supabaseAuth(accessToken);
    const plantao = await this.buscarPlantao(client, plantaoId);
    this.ensureParticipante(usuario, plantao);
    return mapProntuario(await this.buscarProntuarioRow(client, plantaoId));
  }

  async atualizarProntuario(
    usuario: Usuario,
    accessToken: string,
    plantaoId: string,
    input: AtualizarProntuarioMinimoBody,
  ) {
    const client = supabaseAuth(accessToken);
    const plantao = await this.buscarPlantao(client, plantaoId);
    this.ensureProfissionalAlocado(usuario, plantao);
    if (plantao.status !== 'em_andamento') {
      throw new AppError(
        ERROR_CODES.PRONTUARIO_INDISPONIVEL,
        'O prontuario so pode ser editado durante o plantao ativo.',
        409,
      );
    }
    const { data, error } = await client
      .from('prontuarios_minimos')
      .update({
        descricao_cuidado: input.descricaoCuidado,
        intercorrencias: input.intercorrencias,
        tarefas_executadas: input.tarefasExecutadas,
      })
      .eq('plantao_id', plantaoId)
      .eq('profissional_id', usuario.id)
      .eq('status', 'rascunho')
      .select('*')
      .maybeSingle<ProntuarioMinimoRow>();
    if (error) throw dataError();
    if (!data) {
      throw new AppError(
        ERROR_CODES.PRONTUARIO_INDISPONIVEL,
        'O prontuario nao esta disponivel para edicao.',
        409,
      );
    }
    await this.auditar(client, plantaoId, 'prontuario_atualizado');
    return mapProntuario(data);
  }
}
