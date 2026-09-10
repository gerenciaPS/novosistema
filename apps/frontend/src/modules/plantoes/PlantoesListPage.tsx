import { useQuery } from '@tanstack/react-query';
import { CalendarPlus, ChevronRight, ClipboardList } from 'lucide-react';
import { Link, Navigate } from 'react-router-dom';

import { Button } from '@/components/ui/button';
import { getApiErrorMessage } from '@/lib/auth-api';
import { useAuthStore } from '@/stores/auth-store';
import {
  formatDateTime,
  formatMoney,
  plantaoDisplayName,
  statusPlantaoLabel,
  tipoSolicitacaoLabel,
} from './plantao-format';
import { listarPlantoes } from './plantao-api';

export function PlantoesListPage() {
  const usuario = useAuthStore((state) => state.usuario);
  const query = useQuery({ queryKey: ['plantoes'], queryFn: listarPlantoes });

  if (!usuario) return <Navigate replace to="/login" />;
  const error = query.error
    ? getApiErrorMessage(query.error, 'Nao foi possivel carregar os plantoes.')
    : undefined;

  return (
    <div className="grid gap-6">
      <header className="flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium uppercase text-primary">Escala</p>
          <h2 className="mt-2 text-3xl font-semibold leading-tight">Plantoes</h2>
          <p className="mt-2 text-text-muted">
            Demandas abertas, convites diretos e profissionais confirmados.
          </p>
        </div>
        {usuario.tipo === 'familia' && (
          <Button asChild>
            <Link to="/plantoes/novo">
              <CalendarPlus aria-hidden="true" className="size-4" />
              Criar plantao
            </Link>
          </Button>
        )}
      </header>
      {error && (
        <p
          className="rounded-md border border-danger/30 bg-danger/10 p-3 text-sm text-danger"
          role="alert"
        >
          {error}
        </p>
      )}
      {query.isLoading && <p className="text-text-muted">Carregando plantoes...</p>}
      {!query.isLoading && query.data?.length === 0 && (
        <section className="grid justify-items-start gap-4 border-y border-border py-8">
          <ClipboardList aria-hidden="true" className="size-8 text-primary" />
          <div>
            <h3 className="font-semibold">Nenhum plantao por enquanto</h3>
            <p className="mt-1 text-sm text-text-muted">
              As novas demandas e convites aparecem aqui assim que forem criados.
            </p>
          </div>
          {usuario.tipo === 'familia' && (
            <Button asChild>
              <Link to="/plantoes/novo">Criar primeiro plantao</Link>
            </Button>
          )}
        </section>
      )}
      <div className="divide-y divide-border border-y border-border">
        {query.data?.map((plantao) => (
          <article
            className="grid gap-4 py-5 sm:grid-cols-[1fr_auto] sm:items-center"
            key={plantao.id}
          >
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium uppercase text-text-muted">
                <span>{tipoSolicitacaoLabel[plantao.tipoSolicitacao]}</span>
                <span aria-hidden="true">·</span>
                <span>{statusPlantaoLabel[plantao.status]}</span>
              </div>
              <h3 className="mt-2 font-semibold">
                {plantaoDisplayName(plantao.pacienteNome, plantao.inicio)}
              </h3>
              <p className="mt-1 text-sm text-text-muted">
                {formatDateTime(plantao.inicio)} ate {formatDateTime(plantao.fim)}
              </p>
              <p className="mt-2 text-sm">
                {formatMoney(plantao.valorBruto)} · {plantao.duracaoHoras}h
                {plantao.profissionalNome ? ` · ${plantao.profissionalNome}` : ''}
              </p>
            </div>
            <Button asChild variant="ghost">
              <Link to={`/plantoes/${plantao.id}`}>
                Ver plantao
                <ChevronRight aria-hidden="true" className="size-4" />
              </Link>
            </Button>
          </article>
        ))}
      </div>
    </div>
  );
}
