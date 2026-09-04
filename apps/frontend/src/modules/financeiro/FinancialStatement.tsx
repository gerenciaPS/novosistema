import type { ExtratoFinanceiroItem } from '@quero-cuidar/shared';
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';

import { formatDateTime, formatMoney } from '@/modules/plantoes/plantao-format';
import { statusPagamentoLabel } from './financeiro-format';
import { formatTaxaPercentual, seloTaxaLabel } from '@/modules/pagamentos/taxa-format';

export function FinancialStatement({
  items,
  profissional,
}: {
  items: ExtratoFinanceiroItem[];
  profissional: boolean;
}) {
  if (items.length === 0) {
    return (
      <div className="rounded-md border border-dashed border-border p-6 text-center">
        <p className="font-medium">Nenhum movimento neste mes</p>
        <p className="mt-1 text-sm text-text-muted">
          Quando houver cobrancas ou repasses, eles aparecerao aqui.
        </p>
      </div>
    );
  }

  return (
    <ul aria-label="Extrato financeiro" className="divide-y divide-border border-y border-border">
      {items.map((item) => (
        <li
          key={item.pagamentoId}
          className="grid gap-3 py-4 md:grid-cols-[1fr_auto_auto] md:items-center"
        >
          <div>
            <p className="font-medium">Plantao em {formatDateTime(item.inicio)}</p>
            <p className="mt-1 text-sm text-text-muted">
              {item.metodo} · {statusPagamentoLabel[item.statusPagamento]}
            </p>
          </div>
          <dl className="grid grid-cols-2 gap-x-5 gap-y-1 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-text-muted">Bruto</dt>
              <dd className="font-medium">{formatMoney(item.valorBruto)}</dd>
            </div>
            {profissional && (
              <div>
                <dt className="text-text-muted">Taxa</dt>
                <dd className="font-medium">{formatMoney(item.taxaPlataforma)}</dd>
                <dd className="text-xs text-text-muted">
                  {formatTaxaPercentual(item.taxaPercentual)} · {seloTaxaLabel[item.taxaSelo]}
                </dd>
              </div>
            )}
            <div>
              <dt className="text-text-muted">{profissional ? 'Liquido' : 'Situacao'}</dt>
              <dd className="font-medium">
                {profissional
                  ? formatMoney(item.valorLiquido)
                  : statusPagamentoLabel[item.statusPagamento]}
              </dd>
            </div>
          </dl>
          <Link
            aria-label={`Ver plantao de ${formatDateTime(item.inicio)}`}
            className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-primary"
            to={`/plantoes/${item.plantaoId}`}
          >
            Ver plantao <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
