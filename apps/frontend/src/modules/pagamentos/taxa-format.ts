import type { SeloTaxaPlataforma } from '@quero-cuidar/shared';

export const seloTaxaLabel: Record<SeloTaxaPlataforma, string> = {
  sem_selo: 'Sem selo',
  bronze: 'Selo Bronze',
  prata: 'Selo Prata',
  ouro: 'Selo Ouro',
};

export function formatTaxaPercentual(percentual: number) {
  return percentual.toLocaleString('pt-BR', {
    style: 'percent',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}
