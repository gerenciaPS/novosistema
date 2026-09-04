import type { EspacoEscalaCalendario } from '@quero-cuidar/shared';
import { Clock3, Moon, Sun } from 'lucide-react';
import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';
import { CalendarEventCard } from './CalendarEventCard';

type FaixaProps = {
  compact: boolean;
  espacos: EspacoEscalaCalendario[];
  icone: ReactNode;
  label: string;
  mostrarValor: boolean;
  selecionados: Set<string>;
  onToggleSelection?: (espaco: EspacoEscalaCalendario) => void;
  onSelect: (espaco: EspacoEscalaCalendario) => void;
  tom: string;
};

const STATUS_COBERTOS: EspacoEscalaCalendario['status'][] = [
  'confirmado',
  'em_andamento',
  'finalizado',
  'familiar',
];

function FaixaTurno({
  compact,
  espacos,
  icone,
  label,
  mostrarValor,
  selecionados,
  onToggleSelection,
  onSelect,
  tom,
}: FaixaProps) {
  return (
    <section className={cn('rounded-lg border p-2 shadow-sm', tom)} aria-label={`Faixa ${label}`}>
      <header className="mb-1 flex items-center gap-1 text-[0.68rem] font-bold uppercase tracking-wide">
        {icone}
        <span>{label}</span>
      </header>
      <div className="grid gap-1.5">
        {espacos.map((espaco) => (
          <CalendarEventCard
            compact={compact}
            espaco={espaco}
            key={espaco.id}
            mostrarValor={mostrarValor}
            selecionado={selecionados.has(espaco.id)}
            onToggleSelection={onToggleSelection}
            onSelect={onSelect}
          />
        ))}
        {espacos.length === 0 && (
          <span className="rounded border border-dashed border-current/25 px-2 py-2 text-[0.68rem] text-text-muted">
            Sem plantão planejado
          </span>
        )}
      </div>
    </section>
  );
}

function coberturaLabel(espacos: EspacoEscalaCalendario[]) {
  const ativos = espacos.filter(
    (espaco) => espaco.status !== 'desativado' && espaco.status !== 'folga_escala',
  );
  if (ativos.length === 0) return null;
  const cobertos = ativos.filter((espaco) => STATUS_COBERTOS.includes(espaco.status)).length;
  if (cobertos === ativos.length) return { texto: 'Cobertura completa', classe: 'text-success' };
  if (cobertos > 0) return { texto: 'Cobertura parcial', classe: 'text-warning' };
  return { texto: 'Cobertura pendente', classe: 'text-danger' };
}

function FaixaCompacta({
  espacos,
  icone,
  label,
  mostrarValor,
  selecionados,
  onToggleSelection,
  onSelect,
}: Omit<FaixaProps, 'compact' | 'tom'>) {
  return (
    <section className="grid min-w-0 gap-1" aria-label={`Faixa ${label}`}>
      {espacos.map((espaco) => (
        <CalendarEventCard
          compact
          espaco={espaco}
          key={espaco.id}
          mostrarValor={mostrarValor}
          selecionado={selecionados.has(espaco.id)}
          onToggleSelection={onToggleSelection}
          onSelect={onSelect}
        />
      ))}
      {espacos.length === 0 && (
        <span className="flex min-h-11 items-center justify-center rounded-md border border-dashed border-current/25 bg-surface/25 text-text-disabled">
          <span className="scale-110">{icone}</span>
          <span className="sr-only">Sem plantão {label.toLocaleLowerCase('pt-BR')}</span>
        </span>
      )}
    </section>
  );
}

// A visão compacta reduz apenas a densidade da grade mensal.
export function CalendarDayLanes({
  compact = false,
  espacos,
  mostrarDiurno,
  mostrarNoturno,
  mostrarValor = false,
  selecionados = new Set<string>(),
  onToggleSelection,
  onSelect,
}: {
  compact?: boolean;
  espacos: EspacoEscalaCalendario[];
  mostrarDiurno: boolean;
  mostrarNoturno: boolean;
  mostrarValor?: boolean;
  selecionados?: Set<string>;
  onToggleSelection?: (espaco: EspacoEscalaCalendario) => void;
  onSelect: (espaco: EspacoEscalaCalendario) => void;
}) {
  const diurnos = espacos.filter((espaco) => espaco.tipoTurno === 'diurno_12h');
  const noturnos = espacos.filter((espaco) => espaco.tipoTurno === 'noturno_12h');
  const outros = espacos.filter(
    (espaco) => espaco.tipoTurno !== 'diurno_12h' && espaco.tipoTurno !== 'noturno_12h',
  );
  const cobertura = coberturaLabel(espacos);

  if (compact) {
    return (
      <div className="grid min-w-0 grid-cols-1 gap-1">
        {mostrarDiurno && (
          <FaixaCompacta
            espacos={diurnos}
            icone={<Sun aria-hidden="true" className="size-3" />}
            label="Dia"
            mostrarValor={mostrarValor}
            selecionados={selecionados}
            onToggleSelection={onToggleSelection}
            onSelect={onSelect}
          />
        )}
        {mostrarNoturno && (
          <FaixaCompacta
            espacos={noturnos}
            icone={<Moon aria-hidden="true" className="size-3" />}
            label="Noite"
            mostrarValor={mostrarValor}
            selecionados={selecionados}
            onToggleSelection={onToggleSelection}
            onSelect={onSelect}
          />
        )}
        {outros.length > 0 && (
          <div>
            <FaixaCompacta
              espacos={outros}
              icone={<Clock3 aria-hidden="true" className="size-3" />}
              label="Outros horários"
              mostrarValor={mostrarValor}
              selecionados={selecionados}
              onToggleSelection={onToggleSelection}
              onSelect={onSelect}
            />
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="grid gap-1.5">
      {cobertura && (
        <p className={cn('text-[0.68rem] font-semibold', cobertura.classe)}>{cobertura.texto}</p>
      )}
      {mostrarDiurno && (
        <FaixaTurno
          compact={compact}
          espacos={diurnos}
          icone={<Sun aria-hidden="true" className="size-3.5" />}
          label="Dia"
          mostrarValor={mostrarValor}
          selecionados={selecionados}
          onToggleSelection={onToggleSelection}
          onSelect={onSelect}
          tom="border-amber-500/40 bg-amber-500/5"
        />
      )}
      {mostrarNoturno && (
        <FaixaTurno
          compact={compact}
          espacos={noturnos}
          icone={<Moon aria-hidden="true" className="size-3.5" />}
          label="Noite"
          mostrarValor={mostrarValor}
          selecionados={selecionados}
          onToggleSelection={onToggleSelection}
          onSelect={onSelect}
          tom="border-blue-500/40 bg-blue-500/5"
        />
      )}
      {outros.length > 0 && (
        <FaixaTurno
          compact={compact}
          espacos={outros}
          icone={<Clock3 aria-hidden="true" className="size-3.5" />}
          label="Outros horários"
          mostrarValor={mostrarValor}
          selecionados={selecionados}
          onToggleSelection={onToggleSelection}
          onSelect={onSelect}
          tom="border-border bg-surface/30"
        />
      )}
    </div>
  );
}
