import type {
  ResumoFinanceiroFamilia,
  ResumoFinanceiroProfissional,
  TipoUsuario,
} from '@quero-cuidar/shared';
import { useQuery } from '@tanstack/react-query';
import { CalendarClock, Download, WalletCards } from 'lucide-react';
import { Navigate, useSearchParams } from 'react-router-dom';

import { Button } from '@/components/ui/button';
import { getApiErrorMessage } from '@/lib/auth-api';
import { formatDateTime, formatMoney } from '@/modules/plantoes/plantao-format';
import { useAuthStore } from '@/stores/auth-store';
import {
  buscarExtratoFamilia,
  buscarExtratoProfissional,
  buscarProjecaoSemanal,
  buscarResumoFamilia,
  buscarResumoProfissional,
} from './financeiro-api';
import { baixarCsvFinanceiro, mesAnterior, mesAtualLocal } from './financeiro-format';
import { FinancialStatement } from './FinancialStatement';
import { FinancialSummaryCards, type SummaryCard } from './FinancialSummaryCards';
import { MonthlyComparison } from './MonthlyComparison';

type ResumoFinanceiro = ResumoFinanceiroFamilia | ResumoFinanceiroProfissional;
const TIPOS_PROFISSIONAIS = new Set<TipoUsuario>([
  'cuidador',
  'tecnico',
  'enfermeiro',
  'assistente',
]);

function perfilPermitido(tipo: TipoUsuario, perfil: 'familia' | 'profissional') {
  if (tipo === 'familia') return perfil === 'familia';
  return TIPOS_PROFISSIONAIS.has(tipo) && perfil === 'profissional';
}

function mesSelecionado(mesParam: string | null) {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(mesParam ?? '') ? mesParam! : mesAtualLocal();
}

function criarCards(resumo: ResumoFinanceiro | undefined): SummaryCard[] {
  if (!resumo) return [];
  if ('totalBruto' in resumo) {
    return [
      {
        label: 'Bruto no mes',
        value: formatMoney(resumo.totalBruto),
        detail: `${resumo.quantidadePagos} plantoes pagos`,
      },
      {
        label: 'Taxa da plataforma',
        value: formatMoney(resumo.totalTaxa),
        detail: 'Intermediacao registrada',
      },
      {
        label: 'Liquido',
        value: formatMoney(resumo.totalLiquido),
        detail: 'Depois da taxa',
        tone: 'success',
      },
      {
        label: 'A receber',
        value: formatMoney(resumo.totalAReceber),
        detail: `${resumo.quantidadeTransferidos} repasses concluidos`,
        tone: 'warning',
      },
    ];
  }
  return [
    {
      label: 'Pago no mes',
      value: formatMoney(resumo.totalPago),
      detail: `${resumo.quantidadePagos} plantoes pagos`,
      tone: 'success',
    },
    {
      label: 'Estornado',
      value: formatMoney(resumo.totalEstornado),
      detail: `${resumo.quantidadeEstornos} estornos`,
    },
    {
      label: 'Pendente',
      value: formatMoney(resumo.totalPendente),
      detail: `${resumo.quantidadePendentes} cobrancas`,
      tone: 'warning',
    },
  ];
}

// A pagina coordena estados independentes de resumo, extrato, projecao e acesso por perfil.
// eslint-disable-next-line complexity
export function FinanceiroPage({ perfil }: { perfil: 'familia' | 'profissional' }) {
  const usuario = useAuthStore((state) => state.usuario);
  const [searchParams, setSearchParams] = useSearchParams();
  const mes = mesSelecionado(searchParams.get('mes'));
  const mesComparacao = mesAnterior(mes);
  const profissional = perfil === 'profissional';
  const permitido = usuario ? perfilPermitido(usuario.tipo, perfil) : false;
  const resumoQuery = useQuery<ResumoFinanceiro>({
    queryKey: ['financeiro', perfil, 'resumo', mes],
    queryFn: async () => (profissional ? buscarResumoProfissional(mes) : buscarResumoFamilia(mes)),
    enabled: Boolean(usuario && permitido),
  });
  const extratoQuery = useQuery({
    queryKey: ['financeiro', perfil, 'extrato', mes],
    queryFn: () => (profissional ? buscarExtratoProfissional(mes) : buscarExtratoFamilia(mes)),
    enabled: Boolean(usuario && permitido),
  });
  const resumoAnteriorQuery = useQuery<ResumoFinanceiro>({
    queryKey: ['financeiro', perfil, 'resumo', mesComparacao],
    queryFn: async () =>
      profissional ? buscarResumoProfissional(mesComparacao) : buscarResumoFamilia(mesComparacao),
    enabled: Boolean(usuario && permitido),
  });
  const projecaoQuery = useQuery({
    queryKey: ['financeiro', 'profissional', 'projecao-semana'],
    queryFn: buscarProjecaoSemanal,
    enabled: Boolean(usuario && permitido && profissional),
  });

  if (!usuario) return <Navigate replace to="/login" />;
  if (!permitido) return <Navigate replace to="/financeiro" />;

  const items = extratoQuery.data ?? [];
  const cards = criarCards(resumoQuery.data);
  const error =
    resumoQuery.error || extratoQuery.error || resumoAnteriorQuery.error || projecaoQuery.error;
  const valorAtual = resumoQuery.data
    ? 'totalLiquido' in resumoQuery.data
      ? resumoQuery.data.totalLiquido
      : resumoQuery.data.totalPago
    : undefined;
  const valorAnterior = resumoAnteriorQuery.data
    ? 'totalLiquido' in resumoAnteriorQuery.data
      ? resumoAnteriorQuery.data.totalLiquido
      : resumoAnteriorQuery.data.totalPago
    : undefined;

  return (
    <div className="grid gap-6">
      <header className="grid gap-4 border-b border-border pb-5 sm:grid-cols-[1fr_auto] sm:items-end">
        <div>
          <p className="text-sm font-medium uppercase text-primary">Painel financeiro</p>
          <h2 className="mt-2 text-3xl font-semibold leading-tight">
            {profissional ? 'Seus ganhos' : 'Gastos da familia'}
          </h2>
          <p className="mt-2 max-w-2xl text-text-muted">
            {profissional
              ? 'Acompanhe valores brutos, taxa, liquido e repasses confirmados.'
              : 'Acompanhe cobrancas, pagamentos e estornos dos plantoes.'}
          </p>
        </div>
        <label className="grid min-w-44 gap-1 text-sm font-medium">
          Mes do extrato
          <input
            className="min-h-11 rounded-md border border-border bg-bg px-3"
            type="month"
            value={mes}
            onChange={(event) => setSearchParams({ mes: event.target.value })}
          />
        </label>
      </header>

      {(resumoQuery.isLoading || extratoQuery.isLoading) && (
        <p aria-live="polite" className="text-text-muted">
          Carregando informacoes financeiras...
        </p>
      )}
      {cards.length > 0 && <FinancialSummaryCards cards={cards} />}
      {valorAtual !== undefined && valorAnterior !== undefined && (
        <MonthlyComparison anterior={valorAnterior} atual={valorAtual} mes={mes} perfil={perfil} />
      )}

      {profissional && projecaoQuery.data && (
        <section className="flex items-start gap-3 rounded-md border border-info/30 bg-info/10 p-4">
          <CalendarClock aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-info" />
          <div>
            <h3 className="font-semibold">Proximos sete dias</h3>
            <p className="mt-1 text-sm">
              {projecaoQuery.data.quantidade} plantoes · previsao liquida de{' '}
              {formatMoney(projecaoQuery.data.totalLiquido)}
            </p>
            {projecaoQuery.data.plantoes[0] && (
              <p className="mt-1 text-xs text-text-muted">
                Proximo em {formatDateTime(projecaoQuery.data.plantoes[0].inicio)}
              </p>
            )}
          </div>
        </section>
      )}

      <section className="grid gap-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <WalletCards aria-hidden="true" className="size-5 text-primary" />
            <h3 className="text-xl font-semibold">Extrato</h3>
          </div>
          <Button
            className="w-full sm:w-auto"
            disabled={items.length === 0}
            variant="outline"
            onClick={() => baixarCsvFinanceiro(items, mes)}
          >
            <Download aria-hidden="true" className="size-4" />
            Exportar CSV
          </Button>
        </div>
        {!extratoQuery.isLoading && (
          <FinancialStatement items={items} profissional={profissional} />
        )}
      </section>

      {error && (
        <p
          className="rounded-md border border-danger/30 bg-danger/10 p-3 text-sm text-danger"
          role="alert"
        >
          {getApiErrorMessage(error, 'Nao foi possivel carregar o painel financeiro.')}
        </p>
      )}
    </div>
  );
}
