import type { SeloPresenca } from '@quero-cuidar/shared';
import { Award } from 'lucide-react';

const labels: Record<SeloPresenca, string> = {
  bronze: 'Selo Bronze',
  prata: 'Selo Prata',
  ouro: 'Selo Ouro',
};

const styles: Record<SeloPresenca, string> = {
  bronze: 'border-amber-700/30 bg-amber-700/10 text-amber-800',
  prata: 'border-slate-400/40 bg-slate-400/10 text-text',
  ouro: 'border-yellow-500/40 bg-yellow-500/10 text-yellow-700',
};

export function SeloBadge({ selo }: { selo: SeloPresenca | null }) {
  if (!selo) return null;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold ${styles[selo]}`}
    >
      <Award aria-hidden="true" className="size-4" />
      {labels[selo]}
    </span>
  );
}
