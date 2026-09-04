import type { EspacoEscalaCalendario } from '@quero-cuidar/shared';
import { CalendarX2 } from 'lucide-react';

import { CalendarDayLanes } from './CalendarDayLanes';
import { dataParam, diasDoIntervalo, plantoesDoDia } from './calendario-date';

export function CalendarAgendaView({
  inicio,
  fim,
  espacos,
  fusoHorario,
  mostrarValor = false,
  selecionados = new Set<string>(),
  onToggleSelection,
  onSelect,
}: {
  inicio: Date;
  fim: Date;
  espacos: EspacoEscalaCalendario[];
  fusoHorario: string;
  mostrarValor?: boolean;
  selecionados?: Set<string>;
  onToggleSelection?: (espaco: EspacoEscalaCalendario) => void;
  onSelect: (espaco: EspacoEscalaCalendario) => void;
}) {
  const totalDias = Math.max(1, Math.ceil((fim.getTime() - inicio.getTime()) / 86_400_000));
  const dias = diasDoIntervalo(inicio, totalDias).filter(
    (dia) => plantoesDoDia(espacos, dia, fusoHorario).length > 0,
  );
  const mostrarDiurno = espacos.some((espaco) => espaco.tipoTurno === 'diurno_12h');
  const mostrarNoturno = espacos.some((espaco) => espaco.tipoTurno === 'noturno_12h');
  if (dias.length === 0) {
    return (
      <section className="grid justify-items-start gap-3 rounded-lg border border-dashed border-border bg-bg-elevated p-6 shadow-sm">
        <CalendarX2 aria-hidden="true" className="size-7 text-text-muted" />
        <div>
          <h3 className="font-semibold">Nenhum espaço planejado neste período</h3>
          <p className="mt-1 text-sm text-text-muted">
            Configure a escala para gerar automaticamente os horários de cobertura.
          </p>
        </div>
      </section>
    );
  }
  return (
    <div className="grid gap-4" data-testid="calendar-agenda-view">
      {dias.map((dia) => (
        <section className="grid gap-3 rounded-lg border border-border bg-bg-elevated p-4 shadow-sm" key={dataParam(dia)}>
          <header className="border-b border-border pb-3">
            <h3 className="font-semibold capitalize text-primary">
              {new Intl.DateTimeFormat('pt-BR', {
                weekday: 'long',
                day: '2-digit',
                month: 'long',
              }).format(dia)}
            </h3>
          </header>
          <CalendarDayLanes
            espacos={plantoesDoDia(espacos, dia, fusoHorario)}
            mostrarDiurno={mostrarDiurno}
            mostrarNoturno={mostrarNoturno}
            mostrarValor={mostrarValor}
            selecionados={selecionados}
            onToggleSelection={onToggleSelection}
            onSelect={onSelect}
          />
        </section>
      ))}
    </div>
  );
}
