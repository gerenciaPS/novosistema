/* eslint-disable max-lines -- Inventory CRUD and derived reports stay in one orchestrator; photo storage is delegated. */
import {
  ERROR_CODES,
  AlertaMaterialSchema,
  CriarMaterialBodySchema,
  MaterialSchema,
  MesFinanceiroSchema,
  RelatorioMateriaisSchema,
  type AtualizarMaterialBody,
  type ConfirmarFotoMaterialBody,
  type ConsumirMaterialBody,
  type CriarMaterialBody,
  type Material,
  type SolicitarFotoMaterialBody,
  type TipoAlertaMaterial,
  type Usuario,
} from '@quero-cuidar/shared';

import { supabaseAuth } from '../../config/supabase';
import { AppError } from '../../shared/errors/app-error';
import { mesFinanceiroAtual } from '../financeiro/financeiro.service';
import {
  confirmarFotoMaterial,
  removerFotoMaterial,
  solicitarUploadFotoMaterial,
} from './material-foto.service';
import type { MateriaisServiceContract } from './materiais.types';

interface MaterialRow {
  id: string;
  paciente_id: string;
  nome: string;
  categoria: string;
  quantidade: number;
  unidade: string;
  preco_unitario: number | null;
  data_compra: string;
  validade: string | null;
  observacoes: string | null;
  foto_url: string | null;
  recompra_intervalo_dias: number | null;
  proxima_recompra_em: string | null;
  criado_em: string;
  atualizado_em: string;
  consumos_material?: Array<{ quantidade_consumida: number; registrado_em: string }>;
  alertas_materiais?: Array<{ tipo: TipoAlertaMaterial; visualizado_em: string | null }>;
}

const SELECT_MATERIAL =
  'id,paciente_id,nome,categoria,quantidade,unidade,preco_unitario,data_compra,' +
  'validade,observacoes,foto_url,recompra_intervalo_dias,proxima_recompra_em,criado_em,atualizado_em,' +
  'consumos_material(quantidade_consumida,registrado_em),' +
  'alertas_materiais(tipo,visualizado_em)';
const TIPOS_PROFISSIONAIS = new Set(['cuidador', 'tecnico', 'enfermeiro', 'assistente']);

function dadosIndisponiveis() {
  return new AppError(
    ERROR_CODES.SERVICO_DADOS_INDISPONIVEL,
    'Nao foi possivel acessar os materiais.',
    503,
  );
}
function naoEncontrado() {
  return new AppError(ERROR_CODES.MATERIAL_NAO_ENCONTRADO, 'Material nao encontrado.', 404);
}
function arredondar(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

// O calculo combina consumo historico, projecao e validade em um unico resultado auditavel.
// eslint-disable-next-line complexity
export function calcularEstoque(
  quantidade: number,
  consumos: Array<{ quantidade: number; registradoEm: string }>,
  validade: string | null,
  now = new Date(),
) {
  const consumido = consumos.reduce((total, item) => total + item.quantidade, 0);
  const restante = Math.max(0, quantidade - consumido);
  const timestamps = consumos.map((item) => new Date(item.registradoEm).getTime());
  const primeiraData = timestamps.length ? Math.min(...timestamps) : undefined;
  const dias = primeiraData ? Math.max(1, (now.getTime() - primeiraData) / 86_400_000) : 0;
  const media = dias ? consumido / dias : 0;
  const diasRestantes = media > 0 ? restante / media : null;
  const alertas: TipoAlertaMaterial[] = [];
  if (diasRestantes !== null && diasRestantes < 3) alertas.push('estoque_critico');
  else if (diasRestantes !== null && diasRestantes < 7) alertas.push('estoque_baixo');
  if (validade) {
    const diasValidade = (new Date(`${validade}T23:59:59Z`).getTime() - now.getTime()) / 86_400_000;
    if (diasValidade <= 30) alertas.push('validade_proxima');
  }
  return {
    quantidadeConsumida: arredondar(consumido),
    quantidadeRestante: arredondar(restante),
    consumoMedioDiario: arredondar(media),
    diasRestantes: diasRestantes === null ? null : arredondar(Math.max(0, diasRestantes)),
    alertas,
  };
}

function mapRow(row: MaterialRow, fotoUrl: string | null): Material {
  const consumos = (row.consumos_material ?? []).map((item) => ({
    quantidade: Number(item.quantidade_consumida),
    registradoEm: item.registrado_em,
  }));
  const estoque = calcularEstoque(Number(row.quantidade), consumos, row.validade);
  const persistidos = (row.alertas_materiais ?? [])
    .filter((item) => !item.visualizado_em)
    .map((item) => item.tipo);
  return MaterialSchema.parse({
    id: row.id,
    pacienteId: row.paciente_id,
    nome: row.nome,
    categoria: row.categoria,
    quantidade: Number(row.quantidade),
    unidade: row.unidade,
    precoUnitario: row.preco_unitario === null ? null : Number(row.preco_unitario),
    dataCompra: row.data_compra,
    validade: row.validade,
    observacoes: row.observacoes ?? '',
    fotoUrl,
    recompraIntervaloDias:
      row.recompra_intervalo_dias === null ? null : Number(row.recompra_intervalo_dias),
    proximaRecompraEm: row.proxima_recompra_em,
    ...estoque,
    alertas: [...new Set([...estoque.alertas, ...persistidos])],
    criadoEm: row.criado_em,
    atualizadoEm: row.atualizado_em,
  });
}

async function mapRowWithPhoto(accessToken: string, row: MaterialRow) {
  if (!row.foto_url) return mapRow(row, null);
  const { data, error } = await supabaseAuth(accessToken)
    .storage.from('fotos-materiais')
    .createSignedUrl(row.foto_url, 3600);
  return mapRow(row, error ? null : data.signedUrl);
}

// O mapper preserva a diferenca entre campo omitido e recorrencia explicitamente removida.
// eslint-disable-next-line complexity
function payload(input: CriarMaterialBody | AtualizarMaterialBody) {
  const result: Record<string, unknown> = {};
  if (input.nome !== undefined) result.nome = input.nome;
  if (input.categoria !== undefined) result.categoria = input.categoria;
  if (input.quantidade !== undefined) result.quantidade = input.quantidade;
  if (input.unidade !== undefined) result.unidade = input.unidade;
  if (input.precoUnitario !== undefined) result.preco_unitario = input.precoUnitario;
  if (input.dataCompra !== undefined) result.data_compra = input.dataCompra;
  if (input.validade !== undefined) result.validade = input.validade || null;
  if (input.recompraIntervaloDias !== undefined)
    result.recompra_intervalo_dias = input.recompraIntervaloDias;
  if (input.proximaRecompraEm !== undefined) result.proxima_recompra_em = input.proximaRecompraEm;
  if (input.observacoes !== undefined) result.observacoes = input.observacoes || null;
  return result;
}

export class MateriaisService implements MateriaisServiceContract {
  private client(accessToken: string) {
    return supabaseAuth(accessToken);
  }

  private async row(accessToken: string, materialId: string) {
    const { data, error } = await this.client(accessToken)
      .from('materiais')
      .select(SELECT_MATERIAL)
      .eq('id', materialId)
      .is('deletado_em', null)
      .maybeSingle<MaterialRow>();
    if (error) throw dadosIndisponiveis();
    if (!data) throw naoEncontrado();
    return data;
  }

  private async material(accessToken: string, materialId: string) {
    return mapRowWithPhoto(accessToken, await this.row(accessToken, materialId));
  }

  private materialCallback(accessToken: string, materialId: string) {
    return () => this.material(accessToken, materialId);
  }

  async criar(usuario: Usuario, accessToken: string, pacienteId: string, input: CriarMaterialBody) {
    if (usuario.tipo !== 'familia')
      throw new AppError(ERROR_CODES.ACESSO_NEGADO, 'Somente a familia cadastra materiais.', 403);
    const { data, error } = await this.client(accessToken)
      .from('materiais')
      .insert({ paciente_id: pacienteId, ...payload(input) })
      .select(SELECT_MATERIAL)
      .single<MaterialRow>();
    if (error || !data) throw dadosIndisponiveis();
    return mapRowWithPhoto(accessToken, data);
  }

  async listar(_usuario: Usuario, accessToken: string, pacienteId: string) {
    const { data, error } = await this.client(accessToken)
      .from('materiais')
      .select(SELECT_MATERIAL)
      .eq('paciente_id', pacienteId)
      .is('deletado_em', null)
      .order('criado_em', { ascending: false })
      .returns<MaterialRow[]>();
    if (error) throw dadosIndisponiveis();
    return Promise.all((data ?? []).map((row) => mapRowWithPhoto(accessToken, row)));
  }

  // A edicao precisa validar o estado mesclado e preservar o historico de consumo.
  // eslint-disable-next-line complexity
  async atualizar(
    usuario: Usuario,
    accessToken: string,
    materialId: string,
    input: AtualizarMaterialBody,
  ) {
    if (usuario.tipo !== 'familia')
      throw new AppError(ERROR_CODES.ACESSO_NEGADO, 'Somente a familia altera materiais.', 403);
    const atual = await this.material(accessToken, materialId);
    CriarMaterialBodySchema.parse({
      nome: input.nome ?? atual.nome,
      categoria: input.categoria ?? atual.categoria,
      quantidade: input.quantidade ?? atual.quantidade,
      unidade: input.unidade ?? atual.unidade,
      precoUnitario: input.precoUnitario ?? atual.precoUnitario ?? undefined,
      dataCompra: input.dataCompra ?? atual.dataCompra,
      validade: input.validade ?? atual.validade ?? undefined,
      recompraIntervaloDias:
        input.recompraIntervaloDias === undefined
          ? (atual.recompraIntervaloDias ?? undefined)
          : input.recompraIntervaloDias,
      proximaRecompraEm:
        input.proximaRecompraEm === undefined
          ? (atual.proximaRecompraEm ?? undefined)
          : input.proximaRecompraEm,
      observacoes: input.observacoes ?? atual.observacoes,
    });
    if (input.quantidade !== undefined && input.quantidade < atual.quantidadeConsumida) {
      throw new AppError(
        ERROR_CODES.MATERIAL_ESTOQUE_INSUFICIENTE,
        'A quantidade nao pode ser menor que o consumo registrado.',
        409,
      );
    }
    const { data, error } = await this.client(accessToken)
      .from('materiais')
      .update(payload(input))
      .eq('id', materialId)
      .is('deletado_em', null)
      .select(SELECT_MATERIAL)
      .maybeSingle<MaterialRow>();
    if (error) throw dadosIndisponiveis();
    if (!data) throw naoEncontrado();
    return mapRowWithPhoto(accessToken, data);
  }

  async excluir(usuario: Usuario, accessToken: string, materialId: string) {
    if (usuario.tipo !== 'familia')
      throw new AppError(ERROR_CODES.ACESSO_NEGADO, 'Somente a familia exclui materiais.', 403);
    const client = this.client(accessToken);
    const raw = await this.row(accessToken, materialId);
    const { error } = await client.rpc('excluir_material', {
      p_material_id: materialId,
    });
    if (error?.code === 'P0002') throw naoEncontrado();
    if (error) throw dadosIndisponiveis();
    if (raw.foto_url) await client.storage.from('fotos-materiais').remove([raw.foto_url]);
  }

  async consumir(
    usuario: Usuario,
    accessToken: string,
    materialId: string,
    input: ConsumirMaterialBody,
  ) {
    if (!TIPOS_PROFISSIONAIS.has(usuario.tipo))
      throw new AppError(
        ERROR_CODES.ACESSO_NEGADO,
        'Somente o profissional alocado registra consumo.',
        403,
      );
    const { data, error } = await this.client(accessToken).rpc('registrar_consumo_material', {
      p_material_id: materialId,
      p_plantao_id: input.plantaoId,
      p_quantidade: input.quantidade,
    });
    if (error?.code === '23514')
      throw new AppError(ERROR_CODES.MATERIAL_ESTOQUE_INSUFICIENTE, 'Estoque insuficiente.', 409);
    if (error && ['42501', 'P0002', '22023'].includes(error.code))
      throw new AppError(
        ERROR_CODES.MATERIAL_CONSUMO_INDISPONIVEL,
        'Consumo permitido somente durante o plantao alocado.',
        409,
      );
    if (error || typeof data !== 'string') throw dadosIndisponiveis();
    return { id: data };
  }

  async relatorio(usuario: Usuario, accessToken: string, pacienteId: string, mes?: string) {
    if (usuario.tipo !== 'familia')
      throw new AppError(ERROR_CODES.ACESSO_NEGADO, 'Relatorio exclusivo da familia.', 403);
    const selecionado = MesFinanceiroSchema.parse(mes ?? mesFinanceiroAtual());
    const materiais = await this.listar(usuario, accessToken, pacienteId);
    const porCategoria = new Map<string, number>();
    for (const item of materiais.filter((material) =>
      material.dataCompra.startsWith(selecionado),
    )) {
      const gasto = item.precoUnitario === null ? 0 : item.precoUnitario * item.quantidade;
      porCategoria.set(item.categoria, (porCategoria.get(item.categoria) ?? 0) + gasto);
    }
    const categorias = [...porCategoria].map(([categoria, total]) => ({
      categoria,
      total: arredondar(total),
    }));
    return RelatorioMateriaisSchema.parse({
      mes: selecionado,
      total: arredondar(categorias.reduce((sum, item) => sum + item.total, 0)),
      porCategoria: categorias,
    });
  }

  async listarAlertas(usuario: Usuario, accessToken: string, pacienteId: string) {
    if (usuario.tipo !== 'familia')
      throw new AppError(ERROR_CODES.ACESSO_NEGADO, 'Alertas exclusivos da familia.', 403);
    const materiais = await this.listar(usuario, accessToken, pacienteId);
    return materiais.flatMap((material) =>
      material.alertas.map((tipo) =>
        AlertaMaterialSchema.parse({
          materialId: material.id,
          materialNome: material.nome,
          unidade: material.unidade,
          tipo,
          quantidadeRestante: material.quantidadeRestante,
          diasRestantes: material.diasRestantes,
          validade: material.validade,
        }),
      ),
    );
  }

  async solicitarUploadFoto(
    usuario: Usuario,
    accessToken: string,
    materialId: string,
    input: SolicitarFotoMaterialBody,
  ) {
    return solicitarUploadFotoMaterial(
      usuario,
      accessToken,
      materialId,
      input,
      this.materialCallback(accessToken, materialId),
    );
  }

  async confirmarFoto(
    usuario: Usuario,
    accessToken: string,
    materialId: string,
    input: ConfirmarFotoMaterialBody,
  ) {
    return confirmarFotoMaterial(
      usuario,
      accessToken,
      materialId,
      input,
      this.materialCallback(accessToken, materialId),
    );
  }

  async removerFoto(usuario: Usuario, accessToken: string, materialId: string) {
    return removerFotoMaterial(
      usuario,
      accessToken,
      materialId,
      this.materialCallback(accessToken, materialId),
    );
  }
}
