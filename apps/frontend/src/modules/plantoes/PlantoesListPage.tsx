import { useQuery } from '@tanstack/react-query';
import { CalendarPlus, ChevronRight, ClipboardList } from 'lucide-react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';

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
import { filtrarPlantoes } from './plantao-filtros';

export function PlantoesListPage() {
  const usuario = useAuthStore((state) => state.usuario);
  const [searchParams, setSearchParams] = useSearchParams();
  const query = useQuery({ queryKey: ['plantoes'], queryFn: listarPlantoes });

  if (!usuario) return <Navigate replace to="/login" />;
  const error = query.error
    ? getApiErrorMessage(query.error, 'Nao foi possivel carregar os plantoes.')
    : undefined;
  const profissional = ['cuidador', 'tecnico', 'enfermeiro'].includes(usuario.tipo);
  const filtro = searchParams.get('filtro') ?? 'todos';
  const plantoes = filtrarPlantoes(query.data ?? [], profissional ? filtro : 'todos', usuario.id);

  return (
    <div className="grid gap-6">
      <header className="flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium uppercase text-primary">Escala</p>
          <h2 className="mt-2 text-3xl font-semibold leading-tight">Plantoes</h2>
          <p className="mt-2 text-text-muted">
            {profissional
              ? 'Organize oportunidades, convites, compromissos confirmados e histórico.'
              : 'Demandas abertas, convites diretos e profissionais confirmados.'}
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
      {profissional && (
        <nav className="flex flex-wrap gap-2" aria-label="Filtros de plantões">
          {(
            [
              ['todos', 'Todos'],
              ['oportunidades', 'Oportunidades'],
              ['convites', 'Convites'],
              ['confirmados', 'Confirmados'],
              ['em_andamento', 'Em andamento'],
              ['historico', 'Histórico'],
            ] as const
          ).map(([value, label]) => (
            <Button
              key={value}
              size="sm"
              variant={filtro === value ? 'default' : 'outline'}
              onClick={() => setSearchParams(value === 'todos' ? {} : { filtro: value })}
            >
              {label}
            </Button>
          ))}
        </nav>
      )}
      {error && (
        <p
          className="rounded-md border border-danger/30 bg-danger/10 p-3 text-sm text-danger"
          role="alert"
        >
          {error}
        </p>
      )}
      {query.isLoading && <p className="text-text-muted">Carregando plantoes...</p>}
      {query.isSuccess && (
        <PlantaoListEmptyState
          total={query.data.length}
          filtrados={plantoes.length}
          familia={usuario.tipo === 'familia'}
        />
      )}
      <div className="divide-y divide-border border-y border-border">
        {plantoes.map((plantao) => (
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

function PlantaoListEmptyState({
  total,
  filtrados,
  familia,
}: {
  total: number;
  filtrados: number;
  familia: boolean;
}) {
  return (
    <>
      {total === 0 && (
        <section className="grid justify-items-start gap-4 border-y border-border py-8">
          <ClipboardList aria-hidden="true" className="size-8 text-primary" />
          <div>
            <h3 className="font-semibold">Nenhum plantao por enquanto</h3>
            <p className="mt-1 text-sm text-text-muted">
              As novas demandas e convites aparecem aqui assim que forem criados.
            </p>
          </div>
          {familia && (
            <Button asChild>
              <Link to="/plantoes/novo">Criar primeiro plantao</Link>
            </Button>
          )}
        </section>
      )}
      {total > 0 && filtrados === 0 && (
        <section className="rounded-lg border border-dashed border-border p-6">
          <h3 className="font-semibold">Nenhum plantão neste filtro</h3>
          <p className="mt-1 text-sm text-text-muted">
            Escolha outra categoria para consultar os demais plantões.
          </p>
        </section>
      )}
    </>
  );
}
