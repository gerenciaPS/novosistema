import type { Plantao } from '@quero-cuidar/shared';

import { formatTaxaPercentual, seloTaxaLabel } from '@/modules/pagamentos/taxa-format';
import { formatMoney } from './plantao-format';

export function PlantaoFinancialValues({ plantao }: { plantao: Plantao }) {
  return (
    <div>
      <p className="text-sm text-text-muted">Valor</p>
      <p className="mt-1 font-medium">{formatMoney(plantao.valorBruto)}</p>
      <p className="text-sm text-text-muted">
        Liquido profissional: {formatMoney(plantao.valorLiquido)}
      </p>
      <p className="text-sm text-text-muted">
        Intermediação: {formatMoney(plantao.taxaPlataforma)} ·{' '}
        {formatTaxaPercentual(plantao.taxaPercentual)} · {seloTaxaLabel[plantao.taxaSelo]}
      </p>
    </div>
  );
}
