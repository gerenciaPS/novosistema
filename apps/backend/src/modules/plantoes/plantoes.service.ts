/* eslint-disable max-lines */
import {
  DURACAO_MAX_PLANTAO_HORAS,
  ERROR_CODES,
  LIMITE_ALERTA_TRABALHISTA_HORAS,
  PISO_NEGOCIACAO_PERCENTUAL,
  RODADAS_MAXIMAS_NEGOCIACAO,
  TAXA_PLATAFORMA,
  InteressePlantaoSchema,
  NegociacaoPlantaoSchema,
  PlantaoSchema,
  ReagendamentoPlantaoSchema,
  SeriePlantaoSchema,
  type CriarPlantaoBody,
  type DesistirPlantaoBody,
  type InteressePlantao,
  type ManifestarInteressePlantaoBody,
  type NegociacaoPlantao,
  type NegociarPlantaoBody,
  type Plantao,
  type ReagendamentoPlantao,
  type ReagendarPlantaoBody,
  type SeriePlantao,
  type SolicitarRecorrenciaPlantaoBody,
  type StatusPlantao,
  type Usuario,
} from '@quero-cuidar/shared';

import { supabaseAuth } from '../../config/supabase';
import { AppError } from '../../shared/errors/app-error';
import type { PlantoesServiceContract } from './plantoes.types';

type AuthClient = ReturnType<typeof supabaseAuth>;

interface PlantaoRow {
  id: string;
  familia_id: string;
  paciente_id: string;
  profissional_id: string | null;
  espaco_escala_id: string | null;
  tipo_solicitacao: Plantao['tipoSolicitacao'];
  modo_escala: Plantao['modoEscala'];
  status: StatusPlantao;
  inicio: string;
  fim: string;
  duracao_horas: number;
  valor_bruto: number;
  taxa_plataforma: number;
  taxa_selo: Plantao['taxaSelo'];
  taxa_percentual: number;
  taxa_politica: Plantao['taxaPolitica'];
  valor_liquido: number;
  alerta_trabalhista: boolean;
  aceite_risco_id: string | null;
  criado_em: string;
  atualizado_em: string;
  serie_id: string | null;
  numero_ocorrencia: number | null;
  pacientes?: { nome_completo: string } | null;
}

interface InteresseRow {
  id: string;
  plantao_id: string;
  profissional_id: string;
  status: InteressePlantao['status'];
  mensagem: string | null;
  manifestado_em: string;
  respondido_em: string | null;
}

interface NegociacaoRow {
  id: string;
  plantao_id: string;
  rodada: number;
  proponente: NegociacaoPlantao['proponente'];
  valor_proposto: number;
  observacoes: string | null;
  status: NegociacaoPlantao['status'];
  criado_em: string;
}

interface ReagendamentoRow {
  id: string;
  plantao_id: string;
  solicitado_por: string;
  inicio_proposto: string;
  fim_proposto: string;
  status: ReagendamentoPlantao['status'];
  respondido_por: string | null;
  criado_em: string;
  respondido_em: string | null;
}

interface SerieRow {
  id: string;
  plantao_base_id: string;
  familia_id: string;
  profissional_id: string;
  intervalo_dias: SeriePlantao['intervaloDias'];
  total_ocorrencias: number;
  status: SeriePlantao['status'];
  solicitado_por: string;
  respondido_por: string | null;
  criado_em: string;
  respondido_em: string | null;
}

interface TransitionResult {
  plantao_id: string;
  interesse_id?: string | null;
  negociacao_id?: string | null;
}

export function calcularDuracaoHoras(inicio: string, fim: string) {
  return (new Date(fim).getTime() - new Date(inicio).getTime()) / 3_600_000;
}

export function calcularValoresPlantao(valorBruto: number, percentual = TAXA_PLATAFORMA) {
  const taxaPlataforma = Math.round(valorBruto * percentual * 100) / 100;
  return {
    valorBruto,
    taxaPlataforma,
    valorLiquido: Math.round((valorBruto - taxaPlataforma) * 100) / 100,
  };
}

export function exigeAlertaTrabalhista(inicio: string, fim: string) {
  return calcularDuracaoHoras(inicio, fim) > LIMITE_ALERTA_TRABALHISTA_HORAS;
}

export function calcularPisoNegociacao(valorBase: number) {
  return Math.round(valorBase * PISO_NEGOCIACAO_PERCENTUAL * 100) / 100;
}

export function atingiuLimiteNegociacao(rodada: number) {
  return rodada >= RODADAS_MAXIMAS_NEGOCIACAO;
}

function requireFamily(usuario: Usuario) {
  if (usuario.tipo !== 'familia') {
    throw new AppError(ERROR_CODES.ACESSO_NEGADO, 'Somente a familia pode criar plantoes.', 403);
  }
  if (!usuario.perfilCompleto) {
    throw new AppError(
      ERROR_CODES.PERFIL_INCOMPLETO,
      'Complete o perfil familiar antes de criar plantoes.',
      403,
    );
  }
}

function requireProfessional(usuario: Usuario) {
  if (!['cuidador', 'tecnico', 'enfermeiro'].includes(usuario.tipo)) {
    throw new AppError(
      ERROR_CODES.ACESSO_NEGADO,
      'Somente profissionais de plantao podem manifestar interesse.',
      403,
    );
  }
  if (!usuario.perfilCompleto) {
    throw new AppError(
      ERROR_CODES.PERFIL_INCOMPLETO,
      'Complete o perfil profissional antes de aceitar plantoes.',
      403,
    );
  }
}

export function podeConsultarPlantoes(usuario: Usuario) {
  return ['familia', 'cuidador', 'tecnico', 'enfermeiro'].includes(usuario.tipo);
}

function requirePlantaoReader(usuario: Usuario) {
  if (!podeConsultarPlantoes(usuario)) {
    throw new AppError(
      ERROR_CODES.ACESSO_NEGADO,
      'Esta conta nao possui acesso aos plantoes.',
      403,
    );
  }
}

function dataError() {
  return new AppError(
    ERROR_CODES.SERVICO_DADOS_INDISPONIVEL,
    'Nao foi possivel acessar os plantoes.',
    503,
  );
}

function notFound() {
  return new AppError(ERROR_CODES.PLANTAO_NAO_ENCONTRADO, 'Plantao nao encontrado.', 404);
}

function invalidTransition(message: string) {
  return new AppError(ERROR_CODES.PLANTAO_TRANSICAO_INVALIDA, message, 409);
}

function reagendamentoRpcError(message: string) {
  if (message.includes('periodo_reagendamento_invalido')) {
    return invalidTransition(
      'O novo periodo deve estar no futuro e manter a duracao original do plantao.',
    );
  }
  if (message.includes('reagendamento_pendente')) {
    return invalidTransition('Ja existe uma solicitacao de reagendamento aguardando resposta.');
  }
  if (message.includes('reagendamento_indisponivel')) {
    return invalidTransition('Este plantao nao esta disponivel para reagendamento.');
  }
  return null;
}

function recorrenciaRpcError(message: string) {
  if (message.includes('configuracao_recorrencia_invalida')) {
    return invalidTransition('Escolha de 2 a 12 ocorrencias, a cada 7, 14 ou 28 dias.');
  }
  if (message.includes('recorrencia_pendente')) {
    return invalidTransition('Ja existe uma serie pendente ou ativa para este plantao.');
  }
  if (message.includes('recorrencia_indisponivel')) {
    return invalidTransition('Este plantao nao esta disponivel para criar uma serie.');
  }
  return null;
}

function plantaoDomainRpcError(error: { code?: string; message?: string }) {
  const message = error.message ?? '';
  return (
    duplicateInterestError(error) ??
    horarioOcupadoRpcError(message) ??
    reagendamentoRpcError(message) ??
    recorrenciaRpcError(message)
  );
}

function horarioOcupadoRpcError(message: string) {
  if (
    !message.includes('plantao_horario_ja_ocupado') &&
    !message.includes('plantoes_sem_sobreposicao_paciente')
  ) {
    return null;
  }
  return new AppError(
    ERROR_CODES.PLANTAO_TRANSICAO_INVALIDA,
    'Ja existe um plantao para esta pessoa nesse horario. Use o plantao existente.',
    409,
  );
}

function duplicateInterestError(error: { code?: string; message?: string }) {
  if (error.code !== '23505' || !error.message?.includes('interesses_plantao')) return null;
  return new AppError(
    ERROR_CODES.INTERESSE_PLANTAO_JA_MANIFESTADO,
    'Voce ja manifestou interesse neste plantao.',
    409,
  );
}

export function rpcError(error: { code?: string; message?: string }) {
  const message = error.message ?? '';
  const domainError = plantaoDomainRpcError(error);
  if (domainError) return domainError;
  if (message.includes('conflito_agenda')) {
    return new AppError(
      ERROR_CODES.PROFISSIONAL_CONFLITO_AGENDA,
      'O profissional ja possui um plantao confirmado nesse horario.',
      409,
    );
  }
  if (message.includes('paciente_nao_encontrado')) {
    return new AppError(
      ERROR_CODES.PACIENTE_NAO_ENCONTRADO,
      'Cliente assistido nao encontrado.',
      404,
    );
  }
  if (message.includes('profissional_nao_encontrado')) {
    return new AppError(
      ERROR_CODES.PROFISSIONAL_NAO_ENCONTRADO,
      'Profissional nao encontrado ou indisponivel para plantao.',
      404,
    );
  }
  if (message.includes('interesse_nao_encontrado')) {
    return new AppError(
      ERROR_CODES.INTERESSE_PLANTAO_NAO_ENCONTRADO,
      'Este profissional nao manifestou interesse neste plantao.',
      404,
    );
  }
  if (message.includes('negociacao_invalida')) {
    return new AppError(
      ERROR_CODES.NEGOCIACAO_PLANTAO_INVALIDA,
      'A negociacao informada nao e valida para o estado atual.',
      409,
    );
  }
  if (message.includes('risco_trabalhista_nao_aceito')) {
    return new AppError(
      ERROR_CODES.PLANTAO_RISCO_TRABALHISTA_NAO_ACEITO,
      'Plantoes acima de 12h exigem aceite explicito do alerta trabalhista.',
      409,
    );
  }
  if (error.code === 'P0002') return notFound();
  if (error.code === '42501') {
    return new AppError(ERROR_CODES.ACESSO_NEGADO, 'Acao nao permitida para esta conta.', 403);
  }
  if (error.code === 'P0001') return invalidTransition('Transicao de plantao invalida.');
  return dataError();
}

function mapPlantao(
  row: PlantaoRow,
  profissionalNome: string | null = null,
  pacienteNome: string | null = row.pacientes?.nome_completo ?? null,
) {
  return PlantaoSchema.parse({
    id: row.id,
    familiaId: row.familia_id,
    pacienteId: row.paciente_id,
    profissionalId: row.profissional_id,
    tipoSolicitacao: row.tipo_solicitacao,
    modoEscala: row.modo_escala,
    status: row.status,
    inicio: row.inicio,
    fim: row.fim,
    duracaoHoras: Number(row.duracao_horas),
    valorBruto: Number(row.valor_bruto),
    taxaPlataforma: Number(row.taxa_plataforma),
    taxaSelo: row.taxa_selo,
    taxaPercentual: Number(row.taxa_percentual),
    taxaPolitica: row.taxa_politica,
    valorLiquido: Number(row.valor_liquido),
    alertaTrabalhista: row.alerta_trabalhista,
    aceiteRiscoId: row.aceite_risco_id,
    pacienteNome,
    profissionalNome,
    criadoEm: row.criado_em,
    atualizadoEm: row.atualizado_em,
    serieId: row.serie_id,
    numeroOcorrencia: row.numero_ocorrencia,
    espacoEscalaId: row.espaco_escala_id,
  });
}

export function pacienteNomeVisivel(
  usuario: Usuario | undefined,
  row: Pick<PlantaoRow, 'familia_id' | 'profissional_id'>,
  pacienteNome: string | null,
) {
  if (!pacienteNome || !usuario) return pacienteNome;
  if (usuario.tipo === 'familia') {
    return row.familia_id === usuario.id ? pacienteNome : null;
  }
  const profissional = ['cuidador', 'tecnico', 'enfermeiro'].includes(usuario.tipo);
  if (!profissional) return null;
  if (row.profissional_id === usuario.id) return pacienteNome;
  const partes = pacienteNome.trim().split(/\s+/);
  if (partes.length < 2) return partes[0] ?? pacienteNome;
  return `${partes[0]} ${partes.at(-1)?.charAt(0).toUpperCase()}.`;
}

function mapInteresse(row: InteresseRow, profissionalNome: string | null) {
  return InteressePlantaoSchema.parse({
    id: row.id,
    plantaoId: row.plantao_id,
    profissionalId: row.profissional_id,
    profissionalNome,
    status: row.status,
    mensagem: row.mensagem ?? '',
    manifestadoEm: row.manifestado_em,
    respondidoEm: row.respondido_em,
  });
}

function mapNegociacao(row: NegociacaoRow) {
  return NegociacaoPlantaoSchema.parse({
    id: row.id,
    plantaoId: row.plantao_id,
    rodada: row.rodada,
    proponente: row.proponente,
    valorProposto: Number(row.valor_proposto),
    observacoes: row.observacoes ?? '',
    status: row.status,
    criadoEm: row.criado_em,
  });
}

function mapReagendamento(row: ReagendamentoRow) {
  return ReagendamentoPlantaoSchema.parse({
    id: row.id,
    plantaoId: row.plantao_id,
    solicitadoPor: row.solicitado_por,
    inicioProposto: row.inicio_proposto,
    fimProposto: row.fim_proposto,
    status: row.status,
    respondidoPor: row.respondido_por,
    criadoEm: row.criado_em,
    respondidoEm: row.respondido_em,
  });
}

function mapSerie(row: SerieRow, ocorrencias: PlantaoRow[]) {
  return SeriePlantaoSchema.parse({
    id: row.id,
    plantaoBaseId: row.plantao_base_id,
    familiaId: row.familia_id,
    profissionalId: row.profissional_id,
    intervaloDias: Number(row.intervalo_dias),
    totalOcorrencias: Number(row.total_ocorrencias),
    status: row.status,
    solicitadoPor: row.solicitado_por,
    respondidoPor: row.respondido_por,
    criadoEm: row.criado_em,
    respondidoEm: row.respondido_em,
    ocorrencias: ocorrencias.map((item) => ({
      plantaoId: item.id,
      numero: item.numero_ocorrencia ?? 1,
      inicio: item.inicio,
      fim: item.fim,
      status: item.status,
    })),
  });
}

export class PlantoesService implements PlantoesServiceContract {
  private async serieMapeada(client: AuthClient, serie: SerieRow) {
    const { data, error } = await client
      .from('plantoes')
      .select('*')
      .or(`id.eq.${serie.plantao_base_id},serie_id.eq.${serie.id}`)
      .is('deletado_em', null)
      .order('inicio', { ascending: true })
      .returns<PlantaoRow[]>();
    if (error) throw dataError();
    return mapSerie(serie, data ?? []);
  }

  private async buscarSerieRow(client: AuthClient, serieId: string, plantaoBaseId?: string) {
    let query = client.from('series_plantoes').select('*').eq('id', serieId);
    if (plantaoBaseId) query = query.eq('plantao_base_id', plantaoBaseId);
    const { data, error } = await query.maybeSingle<SerieRow>();
    if (error) throw dataError();
    if (!data) throw notFound();
    return data;
  }

  private async buscarReagendamentoRow(
    client: AuthClient,
    plantaoId: string,
    solicitacaoId: string,
  ) {
    const { data, error } = await client
      .from('solicitacoes_reagendamento_plantao')
      .select('*')
      .eq('id', solicitacaoId)
      .eq('plantao_id', plantaoId)
      .maybeSingle<ReagendamentoRow>();
    if (error) throw dataError();
    if (!data) throw notFound();
    return data;
  }

  private async buscarRow(client: AuthClient, plantaoId: string) {
    const { data, error } = await client
      .from('plantoes')
      .select('*, pacientes(nome_completo)')
      .eq('id', plantaoId)
      .is('deletado_em', null)
      .maybeSingle<PlantaoRow>();
    if (error) throw dataError();
    if (!data) throw notFound();
    return data;
  }

  private async profissionalNome(client: AuthClient, profissionalId: string | null) {
    if (!profissionalId) return null;
    const { data, error } = await client.rpc('nome_profissional_visivel', {
      p_profissional_id: profissionalId,
    });
    if (error) return null;
    return typeof data === 'string' ? data : null;
  }

  private async pacienteNomes(client: AuthClient, plantaoIds: string[]) {
    if (plantaoIds.length === 0) return new Map<string, string>();
    const { data, error } = await client.rpc('nomes_pacientes_plantoes_visiveis', {
      p_plantao_ids: plantaoIds,
    });
    if (error) throw dataError();
    return new Map(
      ((data ?? []) as { paciente_nome: string; plantao_id: string }[]).map((item) => [
        item.plantao_id,
        item.paciente_nome,
      ]),
    );
  }

  private async interesseUsuarioStatus(
    client: AuthClient,
    usuario: Usuario | undefined,
    plantaoId: string,
  ) {
    if (!usuario || !['cuidador', 'tecnico', 'enfermeiro'].includes(usuario.tipo)) {
      return undefined;
    }
    const { data, error } = await client
      .from('interesses_plantao')
      .select('status')
      .eq('plantao_id', plantaoId)
      .eq('profissional_id', usuario.id)
      .maybeSingle<{ status: InteressePlantao['status'] }>();
    if (error) throw dataError();
    return data?.status ?? null;
  }

  private async plantaoMapeado(client: AuthClient, plantaoId: string, usuario?: Usuario) {
    const row = await this.buscarRow(client, plantaoId);
    const pacienteNomes = await this.pacienteNomes(client, [plantaoId]);
    const pacienteNome = row.pacientes?.nome_completo ?? pacienteNomes.get(plantaoId) ?? null;
    const plantao = mapPlantao(
      row,
      await this.profissionalNome(client, row.profissional_id),
      pacienteNomeVisivel(usuario, row, pacienteNome),
    );
    return PlantaoSchema.parse({
      ...plantao,
      interesseUsuarioStatus: await this.interesseUsuarioStatus(client, usuario, plantaoId),
    });
  }

  private async transicionar(client: AuthClient, input: Record<string, unknown>) {
    const { data, error } = await client.rpc('transicionar_meu_plantao', input);
    if (error) throw rpcError(error);
    return data as TransitionResult;
  }

  // Mantém o fluxo avulso e permite ocupar atomicamente um espaço planejado.
  // eslint-disable-next-line complexity
  async criar(usuario: Usuario, accessToken: string, input: CriarPlantaoBody) {
    requireFamily(usuario);
    const duracao = calcularDuracaoHoras(input.inicio, input.fim);
    if (duracao <= 0 || duracao > DURACAO_MAX_PLANTAO_HORAS) {
      throw invalidTransition('A duracao do plantao deve ser maior que 0h e no maximo 24h.');
    }
    if (duracao > LIMITE_ALERTA_TRABALHISTA_HORAS && !input.aceitarRiscoTrabalhista) {
      throw rpcError({ message: 'risco_trabalhista_nao_aceito' });
    }
    const client = supabaseAuth(accessToken);
    const { data, error } = input.espacoEscalaId
      ? await client.rpc('criar_plantao_para_espaco', {
          p_espaco_id: input.espacoEscalaId,
          p_profissional_id: input.profissionalId ?? null,
          p_tipo_solicitacao: input.tipoSolicitacao,
          p_modo_escala: input.modoEscala,
          p_valor_bruto: input.valorBruto,
          p_aceitar_risco_trabalhista: input.aceitarRiscoTrabalhista ?? false,
        })
      : await client.rpc('criar_meu_plantao', {
          p_paciente_id: input.pacienteId,
          p_profissional_id: input.profissionalId ?? null,
          p_tipo_solicitacao: input.tipoSolicitacao,
          p_modo_escala: input.modoEscala,
          p_inicio: input.inicio,
          p_fim: input.fim,
          p_valor_bruto: input.valorBruto,
          p_aceitar_risco_trabalhista: input.aceitarRiscoTrabalhista ?? false,
        });
    if (error || typeof data !== 'string') throw error ? rpcError(error) : dataError();
    return this.plantaoMapeado(client, data);
  }

  async listar(usuario: Usuario, accessToken: string) {
    requirePlantaoReader(usuario);
    const client = supabaseAuth(accessToken);
    const { data, error } = await client
      .from('plantoes')
      .select('*, pacientes(nome_completo)')
      .is('deletado_em', null)
      .order('inicio', { ascending: true })
      .returns<PlantaoRow[]>();
    if (error) throw dataError();
    const pacienteNomes = await this.pacienteNomes(
      client,
      (data ?? []).map((row) => row.id),
    );
    return Promise.all(
      (data ?? []).map(async (row) => {
        const pacienteNome = row.pacientes?.nome_completo ?? pacienteNomes.get(row.id) ?? null;
        return mapPlantao(
          row,
          await this.profissionalNome(client, row.profissional_id),
          pacienteNomeVisivel(usuario, row, pacienteNome),
        );
      }),
    );
  }

  async buscar(usuario: Usuario, accessToken: string, plantaoId: string) {
    requirePlantaoReader(usuario);
    return this.plantaoMapeado(supabaseAuth(accessToken), plantaoId, usuario);
  }

  async cancelar(usuario: Usuario, accessToken: string, plantaoId: string) {
    requireFamily(usuario);
    const client = supabaseAuth(accessToken);
    await this.transicionar(client, { p_plantao_id: plantaoId, p_acao: 'cancelar' });
    return this.plantaoMapeado(client, plantaoId);
  }

  async desistir(
    usuario: Usuario,
    accessToken: string,
    plantaoId: string,
    input: DesistirPlantaoBody,
  ) {
    requireProfessional(usuario);
    const client = supabaseAuth(accessToken);
    const { data, error } = await client.rpc('desistir_meu_plantao', {
      p_plantao_id: plantaoId,
      p_motivo: input.motivo,
    });
    if (error || typeof data !== 'string') throw error ? rpcError(error) : dataError();
    return this.plantaoMapeado(client, data, usuario);
  }

  async convidar(usuario: Usuario, accessToken: string, plantaoId: string, profissionalId: string) {
    requireFamily(usuario);
    const client = supabaseAuth(accessToken);
    await this.transicionar(client, {
      p_plantao_id: plantaoId,
      p_acao: 'convidar',
      p_profissional_id: profissionalId,
    });
    return this.plantaoMapeado(client, plantaoId);
  }

  async manifestarInteresse(
    usuario: Usuario,
    accessToken: string,
    plantaoId: string,
    input: ManifestarInteressePlantaoBody,
  ) {
    requireProfessional(usuario);
    const client = supabaseAuth(accessToken);
    const result = await this.transicionar(client, {
      p_plantao_id: plantaoId,
      p_acao: 'manifestar_interesse',
      p_mensagem: input.mensagem || null,
    });
    if (!result.interesse_id) throw dataError();
    const { data, error } = await client
      .from('interesses_plantao')
      .select('id,plantao_id,profissional_id,status,mensagem,manifestado_em,respondido_em')
      .eq('id', result.interesse_id)
      .single<InteresseRow>();
    if (error || !data) throw dataError();
    return mapInteresse(data, await this.profissionalNome(client, usuario.id));
  }

  async listarInteressados(usuario: Usuario, accessToken: string, plantaoId: string) {
    requireFamily(usuario);
    const client = supabaseAuth(accessToken);
    await this.buscarRow(client, plantaoId);
    const { data, error } = await client
      .from('interesses_plantao')
      .select('id,plantao_id,profissional_id,status,mensagem,manifestado_em,respondido_em')
      .eq('plantao_id', plantaoId)
      .order('manifestado_em', { ascending: true })
      .returns<InteresseRow[]>();
    if (error) throw dataError();
    return Promise.all(
      (data ?? []).map(async (row) =>
        mapInteresse(row, await this.profissionalNome(client, row.profissional_id)),
      ),
    );
  }

  async selecionarProfissional(
    usuario: Usuario,
    accessToken: string,
    plantaoId: string,
    profissionalId: string,
  ) {
    requireFamily(usuario);
    const client = supabaseAuth(accessToken);
    await this.transicionar(client, {
      p_plantao_id: plantaoId,
      p_acao: 'selecionar_profissional',
      p_profissional_id: profissionalId,
    });
    return this.plantaoMapeado(client, plantaoId);
  }

  async aceitarConvite(usuario: Usuario, accessToken: string, plantaoId: string) {
    requireProfessional(usuario);
    const client = supabaseAuth(accessToken);
    await this.transicionar(client, { p_plantao_id: plantaoId, p_acao: 'aceitar_convite' });
    return this.plantaoMapeado(client, plantaoId);
  }

  async recusarConvite(usuario: Usuario, accessToken: string, plantaoId: string) {
    requireProfessional(usuario);
    const client = supabaseAuth(accessToken);
    await this.transicionar(client, { p_plantao_id: plantaoId, p_acao: 'recusar_convite' });
    return this.plantaoMapeado(client, plantaoId);
  }

  async negociar(
    _usuario: Usuario,
    accessToken: string,
    plantaoId: string,
    input: NegociarPlantaoBody,
  ) {
    const client = supabaseAuth(accessToken);
    const { data, error } = await client.rpc('negociar_meu_plantao', {
      p_plantao_id: plantaoId,
      p_acao: 'propor',
      p_valor_proposto: input.valorProposto,
      p_observacoes: input.observacoes || null,
    });
    if (error) throw rpcError(error);
    const result = data as TransitionResult;
    if (!result.negociacao_id) throw dataError();
    const { data: row, error: rowError } = await client
      .from('negociacoes_plantao')
      .select('*')
      .eq('id', result.negociacao_id)
      .single<NegociacaoRow>();
    if (rowError || !row) throw dataError();
    return mapNegociacao(row);
  }

  async listarNegociacoes(_usuario: Usuario, accessToken: string, plantaoId: string) {
    const client = supabaseAuth(accessToken);
    await this.buscarRow(client, plantaoId);
    const { data, error } = await client
      .from('negociacoes_plantao')
      .select('*')
      .eq('plantao_id', plantaoId)
      .order('rodada', { ascending: true })
      .returns<NegociacaoRow[]>();
    if (error) throw dataError();
    return (data ?? []).map(mapNegociacao);
  }

  private async responderNegociacao(
    accessToken: string,
    plantaoId: string,
    negociacaoId: string,
    acao: 'aceitar' | 'recusar',
  ) {
    const client = supabaseAuth(accessToken);
    const { error } = await client.rpc('negociar_meu_plantao', {
      p_plantao_id: plantaoId,
      p_acao: acao,
      p_negociacao_id: negociacaoId,
    });
    if (error) throw rpcError(error);
    return this.plantaoMapeado(client, plantaoId);
  }

  async aceitarNegociacao(
    _usuario: Usuario,
    accessToken: string,
    plantaoId: string,
    negociacaoId: string,
  ) {
    return this.responderNegociacao(accessToken, plantaoId, negociacaoId, 'aceitar');
  }

  async recusarNegociacao(
    _usuario: Usuario,
    accessToken: string,
    plantaoId: string,
    negociacaoId: string,
  ) {
    return this.responderNegociacao(accessToken, plantaoId, negociacaoId, 'recusar');
  }

  async aceitarRisco(usuario: Usuario, accessToken: string, plantaoId: string) {
    requireFamily(usuario);
    const client = supabaseAuth(accessToken);
    await this.transicionar(client, { p_plantao_id: plantaoId, p_acao: 'aceitar_risco' });
    return this.plantaoMapeado(client, plantaoId);
  }

  async solicitarReagendamento(
    usuario: Usuario,
    accessToken: string,
    plantaoId: string,
    input: ReagendarPlantaoBody,
  ) {
    requireFamily(usuario);
    const client = supabaseAuth(accessToken);
    const { data, error } = await client.rpc('solicitar_reagendamento_plantao', {
      p_plantao_id: plantaoId,
      p_inicio_proposto: input.inicioProposto,
      p_fim_proposto: input.fimProposto,
    });
    if (error || typeof data !== 'string') throw error ? rpcError(error) : dataError();
    return mapReagendamento(await this.buscarReagendamentoRow(client, plantaoId, data));
  }

  async listarReagendamentos(_usuario: Usuario, accessToken: string, plantaoId: string) {
    const client = supabaseAuth(accessToken);
    await this.buscarRow(client, plantaoId);
    const { data, error } = await client
      .from('solicitacoes_reagendamento_plantao')
      .select('*')
      .eq('plantao_id', plantaoId)
      .order('criado_em', { ascending: false })
      .returns<ReagendamentoRow[]>();
    if (error) throw dataError();
    return (data ?? []).map(mapReagendamento);
  }

  private async responderReagendamento(
    usuario: Usuario,
    accessToken: string,
    plantaoId: string,
    solicitacaoId: string,
    acao: 'aceitar' | 'recusar',
  ) {
    requireProfessional(usuario);
    const client = supabaseAuth(accessToken);
    await this.buscarReagendamentoRow(client, plantaoId, solicitacaoId);
    const { data, error } = await client.rpc('responder_reagendamento_plantao', {
      p_solicitacao_id: solicitacaoId,
      p_acao: acao,
    });
    if (error || data !== plantaoId) throw error ? rpcError(error) : dataError();
    return this.plantaoMapeado(client, plantaoId);
  }

  async aceitarReagendamento(
    usuario: Usuario,
    accessToken: string,
    plantaoId: string,
    solicitacaoId: string,
  ) {
    return this.responderReagendamento(usuario, accessToken, plantaoId, solicitacaoId, 'aceitar');
  }

  async recusarReagendamento(
    usuario: Usuario,
    accessToken: string,
    plantaoId: string,
    solicitacaoId: string,
  ) {
    return this.responderReagendamento(usuario, accessToken, plantaoId, solicitacaoId, 'recusar');
  }

  async solicitarRecorrencia(
    usuario: Usuario,
    accessToken: string,
    plantaoId: string,
    input: SolicitarRecorrenciaPlantaoBody,
  ) {
    requireFamily(usuario);
    const client = supabaseAuth(accessToken);
    const { data, error } = await client.rpc('solicitar_recorrencia_plantao', {
      p_plantao_id: plantaoId,
      p_intervalo_dias: input.intervaloDias,
      p_total_ocorrencias: input.totalOcorrencias,
    });
    if (error || typeof data !== 'string') throw error ? rpcError(error) : dataError();
    return this.serieMapeada(client, await this.buscarSerieRow(client, data, plantaoId));
  }

  async buscarRecorrencia(_usuario: Usuario, accessToken: string, plantaoId: string) {
    const client = supabaseAuth(accessToken);
    const plantao = await this.buscarRow(client, plantaoId);
    let query = client.from('series_plantoes').select('*');
    query = plantao.serie_id
      ? query.eq('id', plantao.serie_id)
      : query.eq('plantao_base_id', plantaoId).order('criado_em', { ascending: false }).limit(1);
    const { data, error } = await query.maybeSingle<SerieRow>();
    if (error) throw dataError();
    return data ? this.serieMapeada(client, data) : null;
  }

  private async responderRecorrencia(
    usuario: Usuario,
    accessToken: string,
    plantaoId: string,
    serieId: string,
    acao: 'aceitar' | 'recusar',
  ) {
    requireProfessional(usuario);
    const client = supabaseAuth(accessToken);
    await this.buscarSerieRow(client, serieId, plantaoId);
    const { data, error } = await client.rpc('responder_recorrencia_plantao', {
      p_serie_id: serieId,
      p_acao: acao,
    });
    if (error || data !== serieId) throw error ? rpcError(error) : dataError();
    return this.serieMapeada(client, await this.buscarSerieRow(client, serieId, plantaoId));
  }

  async aceitarRecorrencia(
    usuario: Usuario,
    accessToken: string,
    plantaoId: string,
    serieId: string,
  ) {
    return this.responderRecorrencia(usuario, accessToken, plantaoId, serieId, 'aceitar');
  }

  async recusarRecorrencia(
    usuario: Usuario,
    accessToken: string,
    plantaoId: string,
    serieId: string,
  ) {
    return this.responderRecorrencia(usuario, accessToken, plantaoId, serieId, 'recusar');
  }
}
