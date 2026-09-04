import type { Paciente } from '@quero-cuidar/shared';
import { Filter, RotateCcw } from 'lucide-react';

import { Button } from '@/components/ui/button';

export interface SearchFilterState {
  pacienteId: string;
  tipo: '' | 'cuidador' | 'tecnico' | 'enfermeiro' | 'assistente';
  distanciaMaxKm: number;
  valorMax: string;
  experiencia: string;
  disponibilidadeEm: string;
  apenasDisponiveis: boolean;
  apenasFavoritos: boolean;
  ordenarPor: 'score' | 'distancia' | 'valor';
}

export const initialSearchFilters: SearchFilterState = {
  pacienteId: '',
  tipo: '',
  distanciaMaxKm: 50,
  valorMax: '',
  experiencia: '',
  disponibilidadeEm: '',
  apenasDisponiveis: false,
  apenasFavoritos: false,
  ordenarPor: 'score',
};

const inputClass =
  'min-h-11 w-full rounded-md border border-border bg-bg px-3 outline-none transition focus:border-primary focus:ring-2 focus:ring-primary-100';

export function ProfessionalSearchFilters({
  patients,
  value,
  onChange,
  onReset,
}: {
  patients: Paciente[];
  value: SearchFilterState;
  onChange: (value: SearchFilterState) => void;
  onReset: () => void;
}) {
  const update = <Key extends keyof SearchFilterState>(key: Key, next: SearchFilterState[Key]) =>
    onChange({ ...value, [key]: next });

  return (
    <section className="grid gap-4 border-y border-border py-5" aria-labelledby="search-filters">
      <div className="flex items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 font-semibold" id="search-filters">
          <Filter aria-hidden="true" className="size-5 text-primary" />
          Filtros
        </h3>
        <Button size="sm" type="button" variant="ghost" onClick={onReset}>
          <RotateCcw aria-hidden="true" className="size-4" />
          Limpar
        </Button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="grid gap-2 text-sm font-medium sm:col-span-2">
          Pessoa assistida
          <select
            className={inputClass}
            value={value.pacienteId}
            onChange={(event) => update('pacienteId', event.target.value)}
          >
            <option value="">Selecione</option>
            {patients.map((patient) => (
              <option key={patient.id} value={patient.id}>
                {patient.nomeCompleto}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-2 text-sm font-medium">
          Tipo profissional
          <select
            className={inputClass}
            value={value.tipo}
            onChange={(event) => update('tipo', event.target.value as SearchFilterState['tipo'])}
          >
            <option value="">Todos</option>
            <option value="cuidador">Cuidador</option>
            <option value="tecnico">Tecnico de enfermagem</option>
            <option value="enfermeiro">Enfermeiro</option>
            <option value="assistente">Equipe multidisciplinar</option>
          </select>
        </label>
        <label className="grid gap-2 text-sm font-medium">
          Distancia maxima
          <select
            className={inputClass}
            value={value.distanciaMaxKm}
            onChange={(event) => update('distanciaMaxKm', Number(event.target.value))}
          >
            <option value={10}>10 km</option>
            <option value={25}>25 km</option>
            <option value={50}>50 km</option>
            <option value={100}>100 km</option>
            <option value={200}>200 km</option>
          </select>
        </label>
        <label className="grid gap-2 text-sm font-medium">
          Valor maximo
          <input
            className={inputClass}
            inputMode="decimal"
            min="0"
            placeholder="R$"
            type="number"
            value={value.valorMax}
            onChange={(event) => update('valorMax', event.target.value)}
          />
        </label>
        <label className="grid gap-2 text-sm font-medium">
          Experiência com diagnóstico
          <input
            className={inputClass}
            placeholder="Ex.: Alzheimer"
            value={value.experiencia}
            onChange={(event) => update('experiencia', event.target.value)}
          />
          <span className="text-xs font-normal text-text-muted">
            Busca nos casos e experiências declarados pelo profissional.
          </span>
        </label>
        <label className="grid gap-2 text-sm font-medium">
          Data e horario
          <input
            className={inputClass}
            type="datetime-local"
            value={value.disponibilidadeEm}
            onChange={(event) => update('disponibilidadeEm', event.target.value)}
          />
        </label>
        <label className="grid gap-2 text-sm font-medium">
          Ordenar por
          <select
            className={inputClass}
            value={value.ordenarPor}
            onChange={(event) =>
              update('ordenarPor', event.target.value as SearchFilterState['ordenarPor'])
            }
          >
            <option value="score">Melhor avaliacao</option>
            <option value="distancia">Menor distancia</option>
            <option value="valor">Menor valor</option>
          </select>
        </label>
      </div>
      <div className="flex flex-wrap gap-5">
        <label className="flex min-h-11 items-center gap-2 text-sm font-medium">
          <input
            checked={value.apenasDisponiveis}
            className="size-4 accent-primary"
            type="checkbox"
            onChange={(event) => update('apenasDisponiveis', event.target.checked)}
          />
          Somente disponiveis
        </label>
        <label className="flex min-h-11 items-center gap-2 text-sm font-medium">
          <input
            checked={value.apenasFavoritos}
            className="size-4 accent-primary"
            type="checkbox"
            onChange={(event) => update('apenasFavoritos', event.target.checked)}
          />
          Somente favoritos
        </label>
      </div>
    </section>
  );
}
