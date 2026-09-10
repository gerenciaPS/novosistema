import type { EspacoEscalaCalendario } from '@quero-cuidar/shared';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { CalendarDayLanes } from './CalendarDayLanes';
import {
  DIAS_SEMANA,
  dataParam,
  diasDoIntervalo,
  inicioSemana,
  plantoesDoDia,
} from './calendario-date';

export function CalendarMonthView({
  dataReferencia,
  espacos,
  fusoHorario,
  titulo,
  mostrarValor = false,
  selecionados = new Set<string>(),
  onAnterior,
  onHoje,
  onProximo,
  onToggleSelection,
  onSelect,
}: {
  dataReferencia: Date;
  espacos: EspacoEscalaCalendario[];
  fusoHorario: string;
  titulo: string;
  mostrarValor?: boolean;
  selecionados?: Set<string>;
  onAnterior: () => void;
  onHoje: () => void;
  onProximo: () => void;
  onToggleSelection?: (espaco: EspacoEscalaCalendario) => void;
  onSelect: (espaco: EspacoEscalaCalendario) => void;
}) {
  const inicioGrade = inicioSemana(
    new Date(dataReferencia.getFullYear(), dataReferencia.getMonth(), 1),
  );
  const diasNoMes = new Date(
    dataReferencia.getFullYear(),
    dataReferencia.getMonth() + 1,
    0,
  ).getDate();
  const deslocamentoPrimeiroDia =
    (new Date(dataReferencia.getFullYear(), dataReferencia.getMonth(), 1).getDay() + 6) % 7;
  const totalDiasGrade = Math.ceil((deslocamentoPrimeiroDia + diasNoMes) / 7) * 7;
  const mostrarDiurno = espacos.some((espaco) => espaco.tipoTurno === 'diurno_12h');
  const mostrarNoturno = espacos.some((espaco) => espaco.tipoTurno === 'noturno_12h');
  const diasGrade = diasDoIntervalo(inicioGrade, totalDiasGrade);
  const semanas = Array.from({ length: totalDiasGrade / 7 }, (_, index) =>
    diasGrade.slice(index * 7, index * 7 + 7),
  );

  return (
    <div
      className="overflow-hidden rounded-lg border border-border bg-bg-elevated shadow-sm"
      data-testid="calendar-month-view"
    >
      <header className="flex items-center justify-between gap-4 border-b border-border bg-bg-elevated p-4">
        <h3 className="text-[22px] font-semibold capitalize text-primary" id="titulo-mes">
          {titulo}
        </h3>
        <div className="flex items-center gap-1">
          <Button aria-label="Mês anterior" size="sm" variant="outline" onClick={onAnterior}>
            <ChevronLeft aria-hidden="true" className="size-4" />
          </Button>
          <Button size="sm" variant="ghost" onClick={onHoje}>
            Hoje
          </Button>
          <Button aria-label="Próximo mês" size="sm" variant="outline" onClick={onProximo}>
            <ChevronRight aria-hidden="true" className="size-4" />
          </Button>
        </div>
      </header>
      <div aria-labelledby="titulo-mes" role="grid">
        <div className="grid grid-cols-7 border-b border-border bg-primary-100" role="row">
          {DIAS_SEMANA.map((dia) => (
            <div
              className="px-2 py-2.5 text-center text-xs font-bold uppercase tracking-wide text-primary"
              key={dia}
              role="columnheader"
            >
              {dia}
            </div>
          ))}
        </div>
        <div role="rowgroup">
          {semanas.map((semana) => (
            <div className="grid grid-cols-7" key={dataParam(semana[0]!)} role="row">
              {semana.map((dia) => {
                const eventos = plantoesDoDia(espacos, dia, fusoHorario);
                const foraDoMes = dia.getMonth() !== dataReferencia.getMonth();
                return (
                  <section
                    className={cn(
                      'min-h-[6.5rem] min-w-0 border-b border-r border-border bg-bg-elevated p-1.5 last:border-r-0',
                      foraDoMes && 'bg-surface/45',
                    )}
                    key={dataParam(dia)}
                    role="gridcell"
                  >
                    <Link
                      className={`inline-flex size-6 items-center justify-center rounded-full text-xs font-semibold transition hover:bg-primary-100 hover:text-primary ${foraDoMes ? 'text-text-muted' : ''}`}
                      to={`?visao=dia&data=${dataParam(dia)}`}
                    >
                      {dia.getDate()}
                    </Link>
                    {!foraDoMes && (
                      <div className="mt-0.5 min-w-0">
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
                    )}
                  </section>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
