import { Star } from 'lucide-react';

export function ScoreStars({ score, total }: { score: number; total?: number }) {
  const rounded = Math.round(score * 10) / 10;
  return (
    <span
      aria-label={
        total === undefined
          ? `Nota ${rounded.toFixed(1)} de 5`
          : `Nota ${rounded.toFixed(1)} de 5 em ${total} avaliacoes`
      }
      className="inline-flex items-center gap-1"
    >
      <Star aria-hidden="true" className="size-4 fill-warning text-warning" />
      <span className="font-medium">{score > 0 ? rounded.toFixed(1) : 'Sem avaliacoes'}</span>
      {total !== undefined && total > 0 && <span className="text-text-muted">({total})</span>}
    </span>
  );
}
