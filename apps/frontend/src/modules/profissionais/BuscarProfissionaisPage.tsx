import type {
  BuscaProfissionaisQuery,
  BuscaProfissionaisResponse,
  Paciente,
  ResultadoBuscaProfissional,
} from '@quero-cuidar/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Search, UsersRound } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';

import { Button } from '@/components/ui/button';
import { getApiErrorMessage } from '@/lib/auth-api';
import { listarPacientes } from '@/modules/pacientes/paciente-api';
import { useAuthStore } from '@/stores/auth-store';
import { ProfessionalCard } from './ProfessionalCard';
import {
  ProfessionalSearchFilters,
  initialSearchFilters,
  type SearchFilterState,
} from './ProfessionalSearchFilters';
import {
  buscarProfissionais,
  desfavoritarProfissional,
  favoritarProfissional,
} from './profissionais-api';

function queryFromFilters(filters: SearchFilterState): BuscaProfissionaisQuery | null {
  if (!filters.pacienteId) return null;
  return {
    pacienteId: filters.pacienteId,
    tipo: filters.tipo || undefined,
    distanciaMaxKm: filters.distanciaMaxKm,
    valorMax: filters.valorMax ? Number(filters.valorMax) : undefined,
    experiencia: filters.experiencia || undefined,
    apenasFavoritos: filters.apenasFavoritos,
    apenasPlantoes: false,
    apenasDisponiveis: filters.apenasDisponiveis,
    disponibilidadeEm: filters.disponibilidadeEm
      ? new Date(filters.disponibilidadeEm).toISOString()
      : undefined,
    ordenarPor: filters.ordenarPor,
    pagina: 1,
    tamanhoPagina: 20,
  };
}

function EmptyResults({ hasPatient }: { hasPatient: boolean }) {
  return (
    <section className="grid justify-items-start gap-4 border-y border-border py-8">
      <UsersRound aria-hidden="true" className="size-8 text-primary" />
      <div>
        <h3 className="font-semibold">
          {hasPatient ? 'Nenhum profissional encontrado' : 'Selecione uma pessoa assistida'}
        </h3>
        <p className="mt-1 text-sm text-text-muted">
          {hasPatient
            ? 'Amplie a distancia ou remova alguns filtros para consultar mais perfis.'
            : 'A distancia e calculada a partir do endereco da pessoa que recebera o cuidado.'}
        </p>
      </div>
      {hasPatient && (
        <Button asChild>
          <Link to="/plantoes/novo">Criar demanda aberta</Link>
        </Button>
      )}
    </section>
  );
}

function NoAvailableProfessionals() {
  return (
    <section className="flex flex-col items-start gap-3 rounded-md border border-warning/30 bg-warning/10 p-4">
      <div>
        <h3 className="font-semibold">Nenhum profissional disponível neste horário</h3>
        <p className="mt-1 text-sm text-text-muted">
          Você ainda pode publicar uma demanda aberta para receber manifestações de interesse.
        </p>
      </div>
      <Button asChild>
        <Link to="/plantoes/novo">Criar demanda aberta</Link>
      </Button>
    </section>
  );
}

function NoPatients() {
  return (
    <section className="grid justify-items-start gap-4 border-y border-border py-8">
      <Search aria-hidden="true" className="size-8 text-primary" />
      <div>
        <h3 className="font-semibold">Cadastre primeiro a pessoa assistida</h3>
        <p className="mt-1 text-sm text-text-muted">
          O endereco do assistido e necessario para calcular a distancia dos profissionais.
        </p>
      </div>
      <Button asChild>
        <Link to="/pacientes/novo">Cadastrar pessoa assistida</Link>
      </Button>
    </section>
  );
}

function SearchResults({
  data,
  error,
  fetching,
  filters,
  favoritePending,
  onFavorite,
}: {
  data?: BuscaProfissionaisResponse;
  error?: string;
  fetching: boolean;
  filters: SearchFilterState;
  favoritePending: boolean;
  onFavorite: (result: ResultadoBuscaProfissional) => void;
}) {
  if (error) {
    return (
      <p
        className="rounded-md border border-danger/30 bg-danger/10 p-3 text-sm text-danger"
        role="alert"
      >
        {error}
      </p>
    );
  }
  if (fetching) return <p className="text-text-muted">Buscando profissionais...</p>;
  if (!data || data.data.length === 0) {
    return <EmptyResults hasPatient={Boolean(filters.pacienteId)} />;
  }
  return (
    <section className="grid gap-4" aria-label="Resultados da busca">
      {!data.data.some((result) => result.disponivel) && <NoAvailableProfessionals />}
      <p className="text-sm text-text-muted">
        {data.paginacao.total} profissional(is) encontrado(s)
      </p>
      {data.data.map((result) => (
        <ProfessionalCard
          experienciaBuscada={filters.experiencia || undefined}
          favoritePending={favoritePending}
          key={result.profissional.usuarioId}
          result={result}
          onFavorite={onFavorite}
        />
      ))}
    </section>
  );
}

function SearchWorkspace({
  patients,
  filters,
  favoritesOnly,
  data,
  error,
  fetching,
  favoritePending,
  onFiltersChange,
  onFavorite,
}: {
  patients: Paciente[];
  filters: SearchFilterState;
  favoritesOnly: boolean;
  data?: BuscaProfissionaisResponse;
  error?: string;
  fetching: boolean;
  favoritePending: boolean;
  onFiltersChange: (filters: SearchFilterState) => void;
  onFavorite: (result: ResultadoBuscaProfissional) => void;
}) {
  return (
    <>
      <ProfessionalSearchFilters
        patients={patients}
        value={filters}
        onChange={onFiltersChange}
        onReset={() =>
          onFiltersChange({
            ...initialSearchFilters,
            pacienteId: filters.pacienteId,
            apenasFavoritos: favoritesOnly,
          })
        }
      />
      <SearchResults
        data={data}
        error={error}
        favoritePending={favoritePending}
        fetching={fetching}
        filters={filters}
        onFavorite={onFavorite}
      />
    </>
  );
}

export function BuscarProfissionaisPage({ favoritesOnly = false }: { favoritesOnly?: boolean }) {
  const usuario = useAuthStore((state) => state.usuario);
  const queryClient = useQueryClient();
  const [filters, setFilters] = useState<SearchFilterState>({
    ...initialSearchFilters,
    apenasFavoritos: favoritesOnly,
  });
  const patientsQuery = useQuery({ queryKey: ['pacientes'], queryFn: listarPacientes });
  useEffect(() => {
    const firstPatient = patientsQuery.data?.[0];
    if (firstPatient && !filters.pacienteId) {
      setFilters((current) => ({ ...current, pacienteId: firstPatient.id }));
    }
  }, [filters.pacienteId, patientsQuery.data]);
  const searchQuery = useMemo(() => queryFromFilters(filters), [filters]);
  const professionalsQuery = useQuery({
    queryKey: ['profissionais', searchQuery],
    queryFn: () => buscarProfissionais(searchQuery!),
    enabled: Boolean(searchQuery),
  });
  const favoriteMutation = useMutation({
    mutationFn: async (result: ResultadoBuscaProfissional) => {
      const action = result.favorito ? desfavoritarProfissional : favoritarProfissional;
      await action(result.profissional.usuarioId);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['profissionais'] });
      await queryClient.invalidateQueries({ queryKey: ['favoritos'] });
    },
  });

  if (!usuario) return <Navigate replace to="/login" />;
  if (usuario.tipo !== 'familia') return <Navigate replace to="/painel" />;
  const patients = patientsQuery.data ?? [];
  const error = professionalsQuery.error
    ? getApiErrorMessage(professionalsQuery.error, 'Nao foi possivel buscar profissionais.')
    : undefined;

  let content = <NoPatients />;
  if (patientsQuery.isLoading)
    content = <p className="text-text-muted">Carregando assistidos...</p>;
  if (patients.length > 0) {
    content = (
      <SearchWorkspace
        data={professionalsQuery.data}
        error={error}
        favoritePending={favoriteMutation.isPending}
        favoritesOnly={favoritesOnly}
        fetching={professionalsQuery.isFetching}
        filters={filters}
        patients={patients}
        onFavorite={(result) => favoriteMutation.mutate(result)}
        onFiltersChange={setFilters}
      />
    );
  }

  return (
    <div className="grid gap-6">
      <header className="grid gap-3 border-b border-border pb-5">
        <p className="text-sm font-medium uppercase text-primary">Rede de cuidado</p>
        <h2 className="text-3xl font-semibold leading-tight">
          {favoritesOnly ? 'Profissionais favoritos' : 'Buscar profissionais'}
        </h2>
        <p className="max-w-3xl text-text-muted">
          Encontre profissionais do cuidado para plantoes e integrantes da equipe multidisciplinar.
        </p>
      </header>
      {content}
    </div>
  );
}
