import { ERROR_CODES, ExtratoFinanceiroItemSchema } from '@quero-cuidar/shared';

import { supabaseAuth } from '../../config/supabase';
import { AppError } from '../../shared/errors/app-error';
import type {
  FinanceiroRepository,
  IntervaloFinanceiro,
  MovimentoFinanceiro,
  PlantaoProjetado,
} from './financeiro.types';

interface PlantaoFinanceiroRow {
  id: string;
  inicio: string;
  status: string;
  familia_id: string;
  profissional_id: string | null;
}

interface PagamentoFinanceiroRow {
  id: string;
  plantao_id: string;
  metodo: string;
  valor_bruto: number;
  taxa_plataforma: number;
  taxa_selo: 'sem_selo' | 'bronze' | 'prata' | 'ouro';
  taxa_percentual: number;
  taxa_politica: 'fixa_mvp' | 'selo_versionada';
  valor_liquido: number;
  status: string;
  repasse_status: string;
  estorno_status: string;
  pago_em: string | null;
  transferido_em: string | null;
  plantoes: PlantaoFinanceiroRow | PlantaoFinanceiroRow[];
}

interface ProjecaoRow {
  id: string;
  inicio: string;
  valor_liquido: number;
  status: 'agendado' | 'em_andamento';
}

const SELECT_FINANCEIRO =
  'id,plantao_id,metodo,valor_bruto,taxa_plataforma,valor_liquido,status,repasse_status,' +
  'taxa_selo,taxa_percentual,taxa_politica,' +
  'estorno_status,pago_em,transferido_em,plantoes!inner(id,inicio,status,familia_id,profissional_id)';

function dadosIndisponiveis() {
  return new AppError(
    ERROR_CODES.SERVICO_DADOS_INDISPONIVEL,
    'Nao foi possivel carregar as informacoes financeiras.',
    503,
  );
}

function primeiroPlantao(row: PagamentoFinanceiroRow) {
  return Array.isArray(row.plantoes) ? row.plantoes[0] : row.plantoes;
}

function mapearPagamento(row: PagamentoFinanceiroRow): MovimentoFinanceiro {
  const plantao = primeiroPlantao(row);
  if (!plantao) throw dadosIndisponiveis();
  return ExtratoFinanceiroItemSchema.parse({
    pagamentoId: row.id,
    plantaoId: row.plantao_id,
    inicio: plantao.inicio,
    metodo: row.metodo,
    statusPagamento: row.status,
    statusPlantao: plantao.status,
    valorBruto: Number(row.valor_bruto),
    taxaPlataforma: Number(row.taxa_plataforma),
    taxaSelo: row.taxa_selo,
    taxaPercentual: Number(row.taxa_percentual),
    taxaPolitica: row.taxa_politica,
    valorLiquido: Number(row.valor_liquido),
    repasseStatus: row.repasse_status,
    estornoStatus: row.estorno_status,
    pagoEm: row.pago_em,
    transferidoEm: row.transferido_em,
  });
}

export function criarFinanceiroRepository(accessToken: string): FinanceiroRepository {
  const client = supabaseAuth(accessToken);

  async function listarPagamentos(
    campoTitular: 'familia_id' | 'profissional_id',
    usuarioId: string,
    intervalo: IntervaloFinanceiro,
  ) {
    const { data, error } = await client
      .from('pagamentos')
      .select(SELECT_FINANCEIRO)
      .eq(`plantoes.${campoTitular}`, usuarioId)
      .gte('plantoes.inicio', intervalo.inicio)
      .lt('plantoes.inicio', intervalo.fim)
      .returns<PagamentoFinanceiroRow[]>();
    if (error) throw dadosIndisponiveis();
    return (data ?? []).map(mapearPagamento).sort((a, b) => b.inicio.localeCompare(a.inicio));
  }

  return {
    listarPagamentosFamilia: (usuarioId, intervalo) =>
      listarPagamentos('familia_id', usuarioId, intervalo),
    listarPagamentosProfissional: (usuarioId, intervalo) =>
      listarPagamentos('profissional_id', usuarioId, intervalo),
    async listarProjecaoProfissional(usuarioId, intervalo): Promise<PlantaoProjetado[]> {
      const { data, error } = await client
        .from('plantoes')
        .select('id,inicio,valor_liquido,status')
        .eq('profissional_id', usuarioId)
        .is('deletado_em', null)
        .in('status', ['agendado', 'em_andamento'])
        .gte('inicio', intervalo.inicio)
        .lt('inicio', intervalo.fim)
        .order('inicio', { ascending: true })
        .returns<ProjecaoRow[]>();
      if (error) throw dadosIndisponiveis();
      return (data ?? []).map((row) => ({
        plantaoId: row.id,
        inicio: row.inicio,
        valorLiquido: Number(row.valor_liquido),
        status: row.status,
      }));
    },
  };
}
