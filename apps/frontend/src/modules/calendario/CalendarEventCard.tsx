import type { EspacoEscalaCalendario } from '@quero-cuidar/shared';
import {
  Ban,
  CircleAlert,
  CircleDollarSign,
  CirclePause,
  Clock3,
  Heart,
  History,
  MessageSquareText,
  Moon,
  Pencil,
  Square,
  SquareCheckBig,
  Sun,
  UserRound,
} from 'lucide-react';

import { cn } from '@/lib/utils';
import {
  categoriaLabel,
  formatarHora,
  formatarMoeda,
  statusEspacoLabel,
  tipoTurnoClass,
} from './calendario-format';
import { CalendarCompactEventChip } from './CalendarCompactEventChip';

function TurnoIcon({ tipo }: { tipo: EspacoEscalaCalendario['tipoTurno'] }) {
  if (tipo === 'diurno_12h') return <Sun aria-label="Turno diurno" className="size-4" />;
  if (tipo === 'noturno_12h') return <Moon aria-label="Turno noturno" className="size-4" />;
  if (tipo === 'oito_horas') return <Clock3 aria-label="Turno de 8 horas" className="size-4" />;
  return <Clock3 aria-label="Turno customizado" className="size-4" />;
}

// O cartão mantém informação acessível independente de turno e ocupação.
// eslint-disable-next-line complexity
export function CalendarEventCard({
  espaco,
  compact = false,
  mostrarValor = false,
  selecionado = false,
  onToggleSelection,
  onSelect,
}: {
  espaco: EspacoEscalaCalendario;
  compact?: boolean;
  mostrarValor?: boolean;
  selecionado?: boolean;
  onToggleSelection?: (espaco: EspacoEscalaCalendario) => void;
  onSelect: (espaco: EspacoEscalaCalendario) => void;
}) {
  if (compact) {
    return (
      <CalendarCompactEventChip
        espaco={espaco}
        mostrarValor={mostrarValor}
        selecionado={selecionado}
        onToggleSelection={onToggleSelection}
        onSelect={onSelect}
      />
    );
  }
  const pessoas = [
    ...(espaco.profissionais ?? (espaco.profissional ? [espaco.profissional] : [])).map(
      (item) => item.nome,
    ),
    ...(espaco.familiares ?? (espaco.familiar ? [espaco.familiar] : [])).map((item) => item.nome),
  ];
  const pessoa = pessoas.length > 1 ? `${pessoas.length} pessoas` : pessoas[0];
  const categoria = espaco.profissional
    ? categoriaLabel[espaco.profissional.categoria]
    : espaco.familiar
      ? 'Familiar'
      : null;
  const label = `${formatarHora(espaco.inicio)}–${formatarHora(espaco.fim)} · ${statusEspacoLabel[espaco.status]}${pessoa ? ` · ${pessoa}` : ''}`;
  const folgaEscala = espaco.status === 'folga_escala';
  return (
    <div className="group relative">
      <button
        aria-label={label}
        className={cn(
          'relative block w-full rounded-md border px-2.5 py-2 pr-8 text-left shadow-sm transition hover:brightness-95 focus-visible:outline-primary',
          tipoTurnoClass[espaco.tipoTurno],
          espaco.status === 'familiar' && 'border-violet-500 bg-violet-500/20 text-text',
          espaco.status === 'desativado' && 'border-border bg-surface opacity-60 line-through',
          folgaEscala &&
            'cursor-not-allowed border-border bg-surface text-text-muted opacity-70 hover:brightness-100',
          espaco.coberturaPendente && 'border-danger ring-2 ring-danger/70',
          selecionado && 'outline outline-2 outline-primary outline-offset-1',
        )}
        disabled={folgaEscala}
        title={espaco.observacao || undefined}
        type="button"
        onClick={() => onSelect(espaco)}
      >
        <span className="flex items-start justify-between gap-2">
          <span className="flex items-center gap-1 text-xs font-semibold">
            {espaco.observacao && (
              <MessageSquareText aria-label="Possui observação" className="size-3.5 shrink-0" />
            )}
            {formatarHora(espaco.inicio)}–{formatarHora(espaco.fim)}
          </span>
          {folgaEscala ? (
            <CirclePause aria-label="Dia inativo" className="size-4" />
          ) : (
            <TurnoIcon tipo={espaco.tipoTurno} />
          )}
        </span>
        <span className="mt-1 flex items-center gap-1 text-xs font-semibold">
          {espaco.status === 'vago' && <CircleAlert aria-hidden="true" className="size-3.5" />}
          {espaco.status === 'desativado' && <Ban aria-hidden="true" className="size-3.5" />}
          {folgaEscala && <CirclePause aria-hidden="true" className="size-3.5" />}
          {statusEspacoLabel[espaco.status]}
        </span>
        {espaco.status === 'vago' && (
          <span className="mt-1 block text-[0.7rem] font-medium">Precisa de plantonista</span>
        )}
        {pessoa && <span className="mt-1 block truncate text-xs font-medium">{pessoa}</span>}
        <span
          className="mt-1 flex items-center gap-1 text-[0.7rem] font-semibold"
          title={mostrarValor ? undefined : formatarMoeda(espaco.valorPrevisto)}
        >
          <CircleDollarSign aria-hidden="true" className="size-3.5 shrink-0" />
          <span
            className={cn(
              mostrarValor
                ? 'inline'
                : 'sr-only group-hover:not-sr-only group-focus-within:not-sr-only',
            )}
          >
            {formatarMoeda(espaco.valorPrevisto)}
          </span>
        </span>
        <span className="mt-2 flex items-center gap-1.5 text-xs text-text-muted">
          <UserRound aria-hidden="true" className="size-3.5 shrink-0" />
          {folgaEscala ? 'Sem necessidade de cobertura' : (categoria ?? 'Ainda não preenchido')}
        </span>
        {(espaco.profissional?.favorito || espaco.profissional?.jaAtendeu) && (
          <span className="mt-2 flex flex-wrap gap-2 text-xs text-primary">
            {espaco.profissional.favorito && (
              <span className="inline-flex items-center gap-1">
                <Heart aria-hidden="true" className="size-3" /> Favorito
              </span>
            )}
            {espaco.profissional.jaAtendeu && (
              <span className="inline-flex items-center gap-1">
                <History aria-hidden="true" className="size-3" /> Já atendeu
              </span>
            )}
          </span>
        )}
      </button>
      {!folgaEscala && (
        <button
          aria-label="Editar plantão"
          className="absolute right-1 top-1 z-20 hidden items-center gap-1 rounded bg-bg-elevated px-1.5 py-1 text-[0.65rem] font-semibold text-primary group-hover:flex group-focus-within:flex"
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onSelect(espaco);
          }}
        >
          <Pencil aria-hidden="true" className="size-3" /> Editar
        </button>
      )}
      {!folgaEscala && onToggleSelection && (
        <button
          aria-label={selecionado ? 'Remover bloco da seleção' : 'Selecionar bloco para somar'}
          aria-pressed={selecionado}
          className="absolute bottom-1.5 right-1.5 z-10 rounded bg-bg-elevated/90 p-0.5 text-primary shadow-sm focus-visible:outline-primary"
          title={selecionado ? 'Remover da soma' : 'Adicionar à soma'}
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onToggleSelection(espaco);
          }}
        >
          {selecionado ? (
            <SquareCheckBig aria-hidden="true" className="size-4" />
          ) : (
            <Square aria-hidden="true" className="size-4" />
          )}
        </button>
      )}
    </div>
  );
}
