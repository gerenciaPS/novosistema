import type { EspacoEscalaCalendario } from '@quero-cuidar/shared';
import { Link } from 'react-router-dom';

import { CalendarDayLanes } from './CalendarDayLanes';
import { dataParam, diasDoIntervalo, plantoesDoDia } from './calendario-date';

export function CalendarWeekView({
  inicio,
  espacos,
  fusoHorario,
  mostrarValor = false,
  selecionados = new Set<string>(),
  onToggleSelection,
  onSelect,
}: {
  inicio: Date;
  espacos: EspacoEscalaCalendario[];
  fusoHorario: string;
  mostrarValor?: boolean;
  selecionados?: Set<string>;
  onToggleSelection?: (espaco: EspacoEscalaCalendario) => void;
  onSelect: (espaco: EspacoEscalaCalendario) => void;
}) {
  const mostrarDiurno = espacos.some((espaco) => espaco.tipoTurno === 'diurno_12h');
  const mostrarNoturno = espacos.some((espaco) => espaco.tipoTurno === 'noturno_12h');

  return (
    <div
      className="grid grid-cols-7 overflow-hidden rounded-lg border border-border bg-bg-elevated shadow-sm"
      data-testid="calendar-week-view"
    >
      {diasDoIntervalo(inicio, 7).map((dia) => {
        const eventos = plantoesDoDia(espacos, dia, fusoHorario);
        return (
          <section
            className="min-h-80 border-r border-border bg-bg-elevated p-2 last:border-r-0"
            key={dataParam(dia)}
          >
            <Link
              className="block rounded-md border-b border-border bg-primary-50 px-2 py-2 text-center transition hover:bg-primary-100"
              to={`?visao=dia&data=${dataParam(dia)}`}
            >
              <span className="block text-xs uppercase text-text-muted">
                {new Intl.DateTimeFormat('pt-BR', { weekday: 'short' }).format(dia)}
              </span>
              <span className="mt-1 block text-lg font-semibold text-primary">{dia.getDate()}</span>
            </Link>
            <div className="mt-2">
              <CalendarDayLanes
                compact
                espacos={eventos}
                mostrarDiurno={mostrarDiurno}
                mostrarNoturno={mostrarNoturno}
                mostrarValor={mostrarValor}
                selecionados={selecionados}
                onToggleSelection={onToggleSelection}
                onSelect={onSelect}
              />
            </div>
          </section>
        );
      })}
    </div>
  );
}
