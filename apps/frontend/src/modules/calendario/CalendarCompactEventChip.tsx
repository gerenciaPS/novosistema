import type { EspacoEscalaCalendario } from '@quero-cuidar/shared';
import {
  Ban,
  CircleDollarSign,
  CirclePause,
  Clock3,
  MessageSquareText,
  Moon,
  Pencil,
  Square,
  SquareCheckBig,
  Sun,
} from 'lucide-react';

import { cn } from '@/lib/utils';
import {
  categoriaLabel,
  formatarHora,
  formatarMoeda,
  statusEspacoLabel,
  tipoTurnoClass,
} from './calendario-format';

function TurnoIconeCompacto({ tipo }: { tipo: EspacoEscalaCalendario['tipoTurno'] }) {
  if (tipo === 'diurno_12h') return <Sun aria-label="Turno diurno" className="size-3" />;
  if (tipo === 'noturno_12h') return <Moon aria-label="Turno noturno" className="size-3" />;
  return <Clock3 aria-label="Turno personalizado" className="size-3" />;
}

function horaResumida(value: string) {
  return formatarHora(value).replace(':00', '');
}

function nomeResumido(nome: string) {
  const partes = nome.trim().split(/\s+/);
  if (partes.length < 2) return partes[0] ?? nome;
  return `${partes[0]} ${partes[1]?.charAt(0)}.`;
}

function statusResumido(espaco: EspacoEscalaCalendario) {
  const pessoas = [
    ...(espaco.profissionais ?? (espaco.profissional ? [espaco.profissional] : [])).map(
      (item) => item.nome,
    ),
    ...(espaco.familiares ?? (espaco.familiar ? [espaco.familiar] : [])).map((item) => item.nome),
  ];
  if (pessoas.length > 1) return `${pessoas.length} pessoas`;
  if (pessoas[0]) return nomeResumido(pessoas[0]);
  const resumos: Partial<Record<EspacoEscalaCalendario['status'], string>> = {
    aguardando_confirmacao: 'Aguard. confirmação',
    desativado: 'Desativ.',
    em_andamento: 'Em curso',
    folga_escala: 'Folga',
    vago: 'Vago',
  };
  return resumos[espaco.status] ?? statusEspacoLabel[espaco.status];
}

function categoriaResumida(espaco: EspacoEscalaCalendario) {
  if (espaco.profissional) return categoriaLabel[espaco.profissional.categoria];
  if (espaco.familiar) return 'Familiar';
  if (espaco.status === 'folga_escala') return 'Sem necessidade de cobertura';
  if (espaco.status === 'desativado') return 'Sem cobertura';
  return 'A definir';
}

// O chip combina estados visuais independentes sem alterar as regras do espaço.
// eslint-disable-next-line complexity
export function CalendarCompactEventChip({
  espaco,
  mostrarValor,
  selecionado,
  onToggleSelection,
  onSelect,
}: {
  espaco: EspacoEscalaCalendario;
  mostrarValor: boolean;
  selecionado: boolean;
  onToggleSelection?: (espaco: EspacoEscalaCalendario) => void;
  onSelect: (espaco: EspacoEscalaCalendario) => void;
}) {
  const pessoa = espaco.profissional?.nome ?? espaco.familiar?.nome;
  const label = `${formatarHora(espaco.inicio)}–${formatarHora(espaco.fim)} · ${statusEspacoLabel[espaco.status]}${pessoa ? ` · ${pessoa}` : ''}`;
  const folgaEscala = espaco.status === 'folga_escala';

  return (
    <div className="group relative min-w-0">
      <button
        aria-label={label}
        className={cn(
          'relative flex min-h-11 w-full min-w-0 flex-col justify-center gap-0.5 rounded-md border px-1.5 py-1 pr-6 text-left shadow-sm transition hover:brightness-95 focus-visible:outline-primary',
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
        <span className="flex w-full min-w-0 items-center gap-1 text-[0.68rem] font-bold leading-3">
          {folgaEscala ? (
            <CirclePause aria-label="Dia inativo" className="size-3 shrink-0" />
          ) : (
            <TurnoIconeCompacto tipo={espaco.tipoTurno} />
          )}
          <span className="shrink-0">
            {horaResumida(espaco.inicio)}-{horaResumida(espaco.fim)}
          </span>
          {espaco.status === 'desativado' && <Ban aria-hidden="true" className="size-3" />}
          <span className="min-w-0 truncate font-semibold">{statusResumido(espaco)}</span>
          {espaco.observacao && (
            <MessageSquareText aria-label="Possui observação" className="size-3 shrink-0" />
          )}
        </span>
        <span className="w-full truncate text-[0.62rem] leading-3 text-text-muted">
          {categoriaResumida(espaco)}
        </span>
        <span
          className="flex max-w-full items-center gap-1 text-[0.62rem] font-semibold leading-3"
          title={mostrarValor ? undefined : formatarMoeda(espaco.valorPrevisto)}
        >
          <CircleDollarSign aria-hidden="true" className="size-3 shrink-0" />
          <span
            className={cn(
              'truncate',
              mostrarValor
                ? 'inline'
                : 'sr-only group-hover:not-sr-only group-focus-within:not-sr-only',
            )}
          >
            {formatarMoeda(espaco.valorPrevisto)}
          </span>
        </span>
      </button>
      {!folgaEscala && (
        <button
          aria-label="Editar plantão"
          className="absolute bottom-1 right-1 z-20 hidden items-center gap-0.5 rounded bg-bg-elevated px-1 py-0.5 text-[0.58rem] font-semibold text-primary group-hover:flex group-focus-within:flex"
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onSelect(espaco);
          }}
        >
          <Pencil aria-hidden="true" className="size-2.5" /> Editar
        </button>
      )}
      {!folgaEscala && onToggleSelection && (
        <button
          aria-label={selecionado ? 'Remover bloco da seleção' : 'Selecionar bloco para somar'}
          aria-pressed={selecionado}
          className="absolute right-1 top-1 z-10 rounded bg-bg-elevated/90 p-0.5 text-primary shadow-sm focus-visible:outline-primary"
          title={selecionado ? 'Remover da soma' : 'Adicionar à soma'}
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onToggleSelection(espaco);
          }}
        >
          {selecionado ? (
            <SquareCheckBig aria-hidden="true" className="size-3.5" />
          ) : (
            <Square aria-hidden="true" className="size-3.5" />
          )}
        </button>
      )}
    </div>
  );
}
