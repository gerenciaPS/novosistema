import { useQuery } from '@tanstack/react-query';
import type { Usuario } from '@quero-cuidar/shared';
import { ClipboardList, LockKeyhole, MessageSquareText } from 'lucide-react';
import { Link, Navigate } from 'react-router-dom';

import { Button } from '@/components/ui/button';
import { getApiErrorMessage } from '@/lib/auth-api';
import { formatDateTime } from '@/modules/plantoes/plantao-format';
import { useAuthStore } from '@/stores/auth-store';
import { listarAvaliacoesRecebidas } from './avaliacoes-api';
import { ScoreStars } from './ScoreStars';
import { ProfessionalReviewReply } from './ProfessionalReviewReply';

const tipoAvaliacaoLabel = {
  familia_para_profissional: 'Avaliação recebida de uma família',
  profissional_para_familia: 'Avaliação recebida de um profissional',
} as const;
const TIPOS_COM_AVALIACOES = new Set(['familia', 'cuidador', 'tecnico', 'enfermeiro']);

function podeAcessarAvaliacoes(usuario: Usuario | null) {
  return Boolean(usuario && TIPOS_COM_AVALIACOES.has(usuario.tipo));
}

export function AvaliacoesRecebidasPage() {
  const usuario = useAuthStore((state) => state.usuario);
  const acessoPermitido = podeAcessarAvaliacoes(usuario);
  const query = useQuery({
    queryKey: ['avaliacoes-recebidas'],
    queryFn: listarAvaliacoesRecebidas,
    enabled: acessoPermitido,
  });

  if (!usuario) return <Navigate replace to="/login" />;
  if (!acessoPermitido) {
    return <Navigate replace to="/painel" />;
  }

  const error = query.error
    ? getApiErrorMessage(query.error, 'Não foi possível carregar as avaliações recebidas.')
    : undefined;

  return (
    <div className="grid gap-6">
      <header className="border-b border-border pb-5">
        <p className="text-sm font-medium uppercase text-primary">Reputação</p>
        <h2 className="mt-2 text-3xl font-semibold leading-tight">Avaliações recebidas</h2>
        <p className="mt-2 max-w-3xl text-text-muted">
          Consulte as notas e os comentários enviados após seus plantões. Comentários privados
          aparecem somente nesta área segura.
        </p>
      </header>

      {error && (
        <p
          className="rounded-md border border-danger/30 bg-danger/10 p-3 text-sm text-danger"
          role="alert"
        >
          {error}
        </p>
      )}

      {query.isLoading && <p className="text-text-muted">Carregando avaliações...</p>}

      {!query.isLoading && !error && query.data?.length === 0 && (
        <section className="grid justify-items-start gap-4 border-y border-border py-8">
          <ClipboardList aria-hidden="true" className="size-8 text-primary" />
          <div>
            <h3 className="font-semibold">Nenhuma avaliação recebida</h3>
            <p className="mt-1 text-sm text-text-muted">
              As avaliações aparecem aqui depois que um plantão finalizado é avaliado.
            </p>
          </div>
          <Button asChild variant="outline">
            <Link to="/plantoes">Ver plantões</Link>
          </Button>
        </section>
      )}

      {query.data && query.data.length > 0 && (
        <ol className="grid gap-4">
          {query.data.map((avaliacao) => (
            <li
              className="grid gap-4 rounded-md border border-border bg-bg-elevated p-5"
              key={avaliacao.id}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-primary">
                    {tipoAvaliacaoLabel[avaliacao.tipo]}
                  </p>
                  <div className="mt-2">
                    <ScoreStars score={avaliacao.nota} />
                  </div>
                </div>
                <time className="text-xs text-text-muted" dateTime={avaliacao.criadoEm}>
                  {formatDateTime(avaliacao.criadoEm)}
                </time>
              </div>

              {avaliacao.comentarioPublico && (
                <section className="border-t border-border pt-4">
                  <h3 className="flex items-center gap-2 text-sm font-semibold">
                    <MessageSquareText aria-hidden="true" className="size-4 text-primary" />
                    Comentário público
                  </h3>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-6">
                    {avaliacao.comentarioPublico}
                  </p>
                </section>
              )}

              {usuario.tipo !== 'familia' &&
                avaliacao.tipo === 'familia_para_profissional' &&
                avaliacao.comentarioPublico && <ProfessionalReviewReply avaliacao={avaliacao} />}

              {avaliacao.comentarioPrivado && (
                <section className="rounded-md border border-primary/20 bg-primary-50 p-4">
                  <h3 className="flex items-center gap-2 text-sm font-semibold">
                    <LockKeyhole aria-hidden="true" className="size-4 text-primary" />
                    Comentário privado — visível somente para você
                  </h3>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-6">
                    {avaliacao.comentarioPrivado}
                  </p>
                </section>
              )}

              {!avaliacao.comentarioPublico && !avaliacao.comentarioPrivado && (
                <p className="border-t border-border pt-4 text-sm text-text-muted">
                  Esta avaliação foi enviada sem comentários.
                </p>
              )}

              <div className="border-t border-border pt-3">
                <Button asChild size="sm" variant="ghost">
                  <Link to={`/plantoes/${avaliacao.plantaoId}`}>Ver plantão relacionado</Link>
                </Button>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
