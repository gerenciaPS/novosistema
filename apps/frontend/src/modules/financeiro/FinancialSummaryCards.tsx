export interface SummaryCard {
  label: string;
  value: string;
  detail: string;
  tone?: 'default' | 'success' | 'warning';
}

const toneClass = {
  default: 'text-text',
  success: 'text-success',
  warning: 'text-warning',
};

export function FinancialSummaryCards({ cards }: { cards: SummaryCard[] }) {
  return (
    <section aria-label="Resumo do mes" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map((card) => (
        <article key={card.label} className="rounded-md border border-border bg-bg-elevated p-4">
          <p className="text-sm text-text-muted">{card.label}</p>
          <p className={`mt-2 text-2xl font-semibold ${toneClass[card.tone ?? 'default']}`}>
            {card.value}
          </p>
          <p className="mt-1 text-xs leading-5 text-text-muted">{card.detail}</p>
        </article>
      ))}
    </section>
  );
}
