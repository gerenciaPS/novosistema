import { useQuery } from '@tanstack/react-query';

import { formatDateTime } from '@/modules/plantoes/plantao-format';
import { listarAvaliacoesPublicas, obterReputacaoProfissional } from './avaliacoes-api';
import { ScoreStars } from './ScoreStars';
import { SeloBadge } from './SeloBadge';

export function ProfessionalReputationSection({ profissionalId }: { profissionalId: string }) {
  const reputationQuery = useQuery({
    queryKey: ['reputacao', profissionalId],
    queryFn: () => obterReputacaoProfissional(profissionalId),
  });
  const reviewsQuery = useQuery({
    queryKey: ['avaliacoes-publicas', profissionalId],
    queryFn: () => listarAvaliacoesPublicas(profissionalId),
  });

  if (reputationQuery.isLoading || reviewsQuery.isLoading) {
    return <p className="text-sm text-text-muted">Carregando reputacao...</p>;
  }
  if (reputationQuery.isError || reviewsQuery.isError || !reputationQuery.data) {
    return <p className="text-sm text-text-muted">A reputacao nao esta disponivel no momento.</p>;
  }
  const reputation = reputationQuery.data;
  const reviews = reviewsQuery.data ?? [];
  return (
    <section className="grid gap-5 border-y border-border py-5" aria-labelledby="reputacao-title">
      <div className="flex flex-wrap items-center gap-3">
        <h3 className="text-lg font-semibold" id="reputacao-title">
          Reputacao profissional
        </h3>
        <SeloBadge selo={reputation.selo} />
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <p className="text-sm text-text-muted">Avaliacoes</p>
          <ScoreStars score={reputation.mediaNotas} total={reputation.totalAvaliacoes} />
        </div>
        <div>
          <p className="text-sm text-text-muted">Conclusao</p>
          <p className="font-medium">{Math.round(reputation.taxaConclusao * 100)}%</p>
        </div>
        <div>
          <p className="text-sm text-text-muted">Plantoes realizados</p>
          <p className="font-medium">{reputation.totalPlantoes}</p>
        </div>
      </div>
      <div>
        <h4 className="font-semibold">Comentarios de familias</h4>
        {reviews.length === 0 ? (
          <p className="mt-2 text-sm text-text-muted">Ainda nao ha comentarios publicos.</p>
        ) : (
          <ul className="mt-3 grid gap-3">
            {reviews.map((review) => (
              <li className="rounded-md border border-border bg-bg-elevated p-4" key={review.id}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <ScoreStars score={review.nota} />
                  <time className="text-xs text-text-muted" dateTime={review.criadoEm}>
                    {formatDateTime(review.criadoEm)}
                  </time>
                </div>
                <p className="mt-2 text-sm leading-6">{review.comentarioPublico}</p>
                {review.respostaProfissional && (
                  <div className="mt-3 border-l-2 border-primary pl-3">
                    <p className="text-xs font-semibold uppercase text-primary">
                      Resposta do profissional
                    </p>
                    <p className="mt-1 text-sm leading-6">{review.respostaProfissional}</p>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
