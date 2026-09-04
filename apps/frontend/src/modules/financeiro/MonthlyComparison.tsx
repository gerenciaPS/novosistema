import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';

import { formatMoney } from '@/modules/plantoes/plantao-format';
import { calcularComparacaoMensal, formatMonth, mesAnterior } from './financeiro-format';

export function MonthlyComparison({
  atual,
  anterior,
  mes,
  perfil,
}: {
  atual: number;
  anterior: number;
  mes: string;
  perfil: 'familia' | 'profissional';
}) {
  const { diferenca, percentual } = calcularComparacaoMensal(atual, anterior);
  const aumentou = diferenca > 0;
  const diminuiu = diferenca < 0;
  const Icon = aumentou ? ArrowUpRight : diminuiu ? ArrowDownRight : Minus;
  const variacao = aumentou ? 'a mais' : diminuiu ? 'a menos' : 'sem alteração';
  const titulo =
    perfil === 'profissional'
      ? 'Líquido comparado ao mês anterior'
      : 'Gastos pagos comparados ao mês anterior';

  return (
    <section
      aria-label="Comparação mensal"
      className="flex flex-col gap-3 rounded-md border border-primary/25 bg-primary-50 p-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-start gap-3">
        <Icon aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-primary" />
        <div>
          <h3 className="font-semibold">{titulo}</h3>
          <p className="mt-1 text-sm text-text-muted">
            Referência: {formatMonth(mesAnterior(mes))}
          </p>
        </div>
      </div>
      <div className="sm:text-right">
        <p className="font-semibold">
          {diferenca === 0 ? formatMoney(0) : formatMoney(Math.abs(diferenca))} {variacao}
        </p>
        <p className="mt-1 text-xs text-text-muted">
          {percentual === null
            ? anterior === 0 && atual > 0
              ? 'O mês anterior não teve movimentação.'
              : 'Sem base de movimentação para percentual.'
            : `${percentual.toLocaleString('pt-BR', { minimumFractionDigits: 1 })}% de variação`}
        </p>
      </div>
    </section>
  );
}
