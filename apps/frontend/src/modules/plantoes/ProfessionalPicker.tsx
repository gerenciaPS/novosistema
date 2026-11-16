import type { BuscaProfissionaisQuery, ProfissionalPublico } from '@quero-cuidar/shared';
import { useQuery } from '@tanstack/react-query';
import { Check, Heart, MapPin, Search, UserRound, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { getApiErrorMessage } from '@/lib/auth-api';
import { professionalTypeName } from '@/modules/profissionais/ProfessionalCard';
import { buscarProfissionais } from '@/modules/profissionais/profissionais-api';

type PlantaoProfessionalType = '' | 'cuidador' | 'tecnico' | 'enfermeiro';

const inputClass =
  'min-h-11 w-full rounded-md border border-border bg-bg px-3 outline-none transition focus:border-primary focus:ring-2 focus:ring-primary-100';

function dateTimeLocalSaoPauloToIso(value: string) {
  const localDateTime = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)
    ? `${value}:00-03:00`
    : value;
  return new Date(localDateTime).toISOString();
}

function ProfessionalAvatar({ profissional }: { profissional: ProfissionalPublico }) {
  return (
    <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary-50 text-primary">
      {profissional.fotoUrl ? (
        <img
          alt={`Foto de ${profissional.nomeCompleto}`}
          className="size-full object-cover"
          src={profissional.fotoUrl}
        />
      ) : (
        <UserRound aria-hidden="true" className="size-6" />
      )}
    </div>
  );
}

function SelectedProfessional({
  profissional,
  onClear,
  onEdit,
}: {
  profissional: ProfissionalPublico;
  onClear: () => void;
  onEdit: () => void;
}) {
  return (
    <div className="grid gap-4 rounded-md border border-success/40 bg-success/5 p-4 sm:grid-cols-[auto_1fr_auto] sm:items-center">
      <ProfessionalAvatar profissional={profissional} />
      <div className="min-w-0">
        <p className="flex items-center gap-2 text-sm font-medium text-success">
          <Check aria-hidden="true" className="size-4" />
          Profissional selecionado
        </p>
        <p className="mt-1 truncate font-semibold">{profissional.nomeCompleto}</p>
        <p className="text-sm text-text-muted">
          {professionalTypeName(profissional)} · {profissional.codigoPublico}
        </p>
      </div>
      <div className="flex flex-wrap gap-2 sm:justify-end">
        <Button type="button" variant="outline" onClick={onEdit}>
          Trocar
        </Button>
        <Button
          aria-label="Remover profissional selecionado"
          type="button"
          variant="ghost"
          onClick={onClear}
        >
          <X aria-hidden="true" className="size-4" />
          Remover
        </Button>
      </div>
    </div>
  );
}

// O seletor concentra os estados de busca e de seleção para preservar o contexto ao alternar filtros.
// eslint-disable-next-line complexity
export function ProfessionalPicker({
  pacienteId,
  inicio,
  fim,
  value,
  onChange,
}: {
  pacienteId: string;
  inicio: string;
  fim: string;
  value: ProfissionalPublico | null;
  onChange: (value: ProfissionalPublico | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [tipo, setTipo] = useState<PlantaoProfessionalType>('');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const scheduleReady = Boolean(
    inicio && fim && dateTimeLocalSaoPauloToIso(fim) > dateTimeLocalSaoPauloToIso(inicio),
  );

  useEffect(() => {
    const timeout = window.setTimeout(() => setDebouncedSearch(search.trim()), 250);
    return () => window.clearTimeout(timeout);
  }, [search]);

  const filters = useMemo<BuscaProfissionaisQuery | null>(() => {
    if (!pacienteId) return null;
    return {
      pacienteId,
      termo: debouncedSearch.length >= 2 ? debouncedSearch : undefined,
      tipo: tipo || undefined,
      distanciaMaxKm: 200,
      apenasFavoritos: favoritesOnly,
      apenasPlantoes: true,
      apenasDisponiveis: false,
      disponibilidadeEm: scheduleReady ? dateTimeLocalSaoPauloToIso(inicio) : undefined,
      disponibilidadeAte: scheduleReady ? dateTimeLocalSaoPauloToIso(fim) : undefined,
      ordenarPor: 'score',
      pagina: 1,
      tamanhoPagina: 50,
    };
  }, [debouncedSearch, favoritesOnly, fim, inicio, pacienteId, scheduleReady, tipo]);

  const professionalsQuery = useQuery({
    queryKey: ['profissionais', 'seletor-plantao', filters],
    queryFn: () => buscarProfissionais(filters!),
    enabled: open && Boolean(filters),
  });
  const error = professionalsQuery.error
    ? getApiErrorMessage(professionalsQuery.error, 'Não foi possível buscar profissionais.')
    : undefined;

  if (value && !open) {
    return (
      <section className="grid gap-2" aria-labelledby="selected-professional-label">
        <h3 className="text-sm font-medium" id="selected-professional-label">
          Buscar profissional
        </h3>
        <SelectedProfessional
          profissional={value}
          onClear={() => onChange(null)}
          onEdit={() => setOpen(true)}
        />
      </section>
    );
  }

  if (!open) {
    return (
      <section className="grid gap-2" aria-labelledby="professional-picker-label">
        <h3 className="text-sm font-medium" id="professional-picker-label">
          Buscar profissional
        </h3>
        <button
          className="flex min-h-12 items-center gap-3 rounded-md border border-border bg-bg px-4 text-left transition hover:border-primary hover:bg-primary-50 disabled:cursor-not-allowed disabled:opacity-60"
          disabled={!pacienteId || !scheduleReady}
          type="button"
          onClick={() => setOpen(true)}
        >
          <Search aria-hidden="true" className="size-5 shrink-0 text-primary" />
          <span>
            <span className="block font-medium">Encontre por nome, código ou categoria</span>
            <span className="block text-sm text-text-muted">
              {!pacienteId
                ? 'Selecione primeiro a pessoa assistida.'
                : !scheduleReady
                  ? 'Informe o início e o fim do plantão para verificar a agenda.'
                  : 'Você também pode consultar somente os seus favoritos.'}
            </span>
          </span>
        </button>
      </section>
    );
  }

  const results = professionalsQuery.data?.data ?? [];

  return (
    <section
      className="grid gap-4 rounded-md border border-border bg-bg-elevated p-4"
      aria-labelledby="professional-picker-heading"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold" id="professional-picker-heading">
            Buscar profissional
          </h3>
          <p className="mt-1 text-sm text-text-muted">
            Pesquise como faria com um contato. O identificador interno não será exibido.
          </p>
        </div>
        <Button
          aria-label="Fechar busca de profissionais"
          type="button"
          variant="ghost"
          onClick={() => setOpen(false)}
        >
          <X aria-hidden="true" className="size-5" />
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_14rem]">
        <label className="grid gap-2 text-sm font-medium">
          Nome ou código profissional
          <span className="relative">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-muted"
            />
            <input
              autoFocus
              className={`${inputClass} pl-10`}
              placeholder="Ex.: Marina ou QC-A1B2C3D4"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </span>
        </label>
        <label className="grid gap-2 text-sm font-medium">
          Categoria profissional
          <select
            className={inputClass}
            value={tipo}
            onChange={(event) => setTipo(event.target.value as PlantaoProfessionalType)}
          >
            <option value="">Todas as categorias</option>
            <option value="cuidador">Cuidador(a)</option>
            <option value="tecnico">Técnico(a) de enfermagem</option>
            <option value="enfermeiro">Enfermeiro(a)</option>
          </select>
        </label>
      </div>

      <div className="flex flex-wrap gap-2" aria-label="Origem dos profissionais">
        <Button
          aria-pressed={!favoritesOnly}
          type="button"
          variant={favoritesOnly ? 'outline' : 'secondary'}
          onClick={() => setFavoritesOnly(false)}
        >
          Todos
        </Button>
        <Button
          aria-pressed={favoritesOnly}
          type="button"
          variant={favoritesOnly ? 'secondary' : 'outline'}
          onClick={() => setFavoritesOnly(true)}
        >
          <Heart aria-hidden="true" className="size-4" />
          Favoritos
        </Button>
      </div>

      {error && (
        <p
          className="rounded-md border border-danger/30 bg-danger/10 p-3 text-sm text-danger"
          role="alert"
        >
          {error}
        </p>
      )}
      {professionalsQuery.isFetching && (
        <p className="text-sm text-text-muted">Buscando profissionais...</p>
      )}
      {!professionalsQuery.isFetching && !error && results.length === 0 && (
        <div className="border-y border-border py-5">
          <p className="font-medium">
            {favoritesOnly ? 'Nenhum favorito encontrado' : 'Nenhum profissional encontrado'}
          </p>
          <p className="mt-1 text-sm text-text-muted">
            Tente outro nome, código ou categoria profissional.
          </p>
        </div>
      )}
      {!error && results.length > 0 && (
        <div
          className="grid max-h-[26rem] gap-2 overflow-y-auto pr-1"
          aria-label="Profissionais encontrados"
        >
          {results.map((result) => {
            const { profissional } = result;
            const selected = value?.usuarioId === profissional.usuarioId;
            return (
              <article
                className="flex flex-col gap-3 rounded-md border border-border bg-bg p-3 sm:flex-row sm:items-center"
                key={profissional.usuarioId}
              >
                <ProfessionalAvatar profissional={profissional} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate font-semibold">{profissional.nomeCompleto}</p>
                    {result.favorito && (
                      <Heart aria-label="Favorito" className="size-4 fill-danger text-danger" />
                    )}
                  </div>
                  <p className="text-sm text-primary">{professionalTypeName(profissional)}</p>
                  {!result.disponivel && (
                    <p className="mt-1 text-sm font-medium text-warning">
                      {result.motivoIndisponibilidade === 'conflito_agenda'
                        ? 'Já possui plantão confirmado nesse horário'
                        : 'Fora da disponibilidade informada'}
                    </p>
                  )}
                  <p className="mt-1 flex flex-wrap gap-x-3 text-xs text-text-muted">
                    <span>{profissional.codigoPublico}</span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin aria-hidden="true" className="size-3.5" />
                      {result.distanciaKm?.toFixed(1)} km · {profissional.cidade}/{profissional.uf}
                    </span>
                  </p>
                </div>
                <Button
                  disabled={selected || !result.disponivel}
                  type="button"
                  variant={selected ? 'secondary' : 'outline'}
                  onClick={() => {
                    onChange(profissional);
                    setOpen(false);
                  }}
                >
                  {selected ? 'Selecionado' : result.disponivel ? 'Selecionar' : 'Indisponível'}
                </Button>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
