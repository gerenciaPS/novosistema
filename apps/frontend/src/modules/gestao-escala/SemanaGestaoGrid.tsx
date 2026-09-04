import type {
  PagadorEscala,
  PlantaoSemanaGestao,
  SemanaGestaoEscala,
} from '@quero-cuidar/shared';
import { Clock3, Plus, X } from 'lucide-react';

import { dataParam, diasDaSemana } from './semana-gestao-date';

const weekday = new Intl.DateTimeFormat('pt-BR', { weekday: 'short' });
const shortDate = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' });

function displayPayerName(pagador?: PagadorEscala) {
  return pagador?.tipo === 'empresa' ? 'Empresa' : (pagador?.nome ?? 'Pagador');
}

function Counter({ confirmed, label, pending }: { confirmed: number; label: string; pending: number }) {
  const level = confirmed > 2 ? 'risk' : confirmed === 2 ? 'limit' : 'safe';
  return (
    <span
      className="scale-approved-counter"
      data-level={level}
      title={pending > 0 ? `${pending} convite(s) ainda não confirmado(s)` : undefined}
    >
      {label} {confirmed}/2{pending > 0 ? ' ⏳' : ''}
    </span>
  );
}

function ShiftTag({
  byProfessional,
  onConfirmRisk,
  onRemove,
  pagador,
  plantao,
  professionalName,
}: {
  byProfessional: boolean;
  onConfirmRisk: (plantaoId: string) => void;
  onRemove: (plantao: PlantaoSemanaGestao) => void;
  pagador?: PagadorEscala;
  plantao: PlantaoSemanaGestao;
  professionalName: string;
}) {
  const otherName = byProfessional ? displayPayerName(pagador) : professionalName;
  const title = plantao.convitePendente
    ? `Convite não confirmado · ${otherName}`
    : plantao.excedeLimiteSemanal
      ? `Limite semanal excedido · ${otherName}`
      : otherName;

  return (
    <div
      className="scale-approved-shift"
      data-company={!byProfessional || pagador?.tipo === 'empresa'}
      data-pending={plantao.convitePendente}
      data-risk={plantao.excedeLimiteSemanal}
      title={title}
    >
      <button
        className="min-w-0 flex-1 truncate text-left"
        type="button"
        onClick={() => plantao.excedeLimiteSemanal && !plantao.riscoConfirmado
          ? onConfirmRisk(plantao.id)
          : undefined}
      >
        {plantao.turno === 'diurno' ? 'D' : 'N'} · {otherName}
        {plantao.convitePendente && <Clock3 aria-label="Convite não confirmado" className="ml-1 inline size-3" />}
      </button>
      <button
        aria-label={`Remover plantão de ${otherName}`}
        className="shrink-0 opacity-55 hover:opacity-100"
        title="Remover plantão"
        type="button"
        onClick={() => onRemove(plantao)}
      >
        <X className="size-3" />
      </button>
    </div>
  );
}

function countersByPair(plantoes: PlantaoSemanaGestao[], otherId: string) {
  const pair = plantoes.filter(
    (item) => item.profissionalId === otherId || item.pagadorId === otherId,
  );
  return {
    confirmed: pair.filter((item) => item.confirmadoNoLimite).length,
    pending: pair.filter((item) => item.convitePendente).length,
  };
}

export function SemanaGestaoGrid({
  semana,
  visao,
  selectedRowIds,
  onConfirmRisk,
  onCreateInvite,
  onRemove,
}: {
  semana: SemanaGestaoEscala;
  visao: 'profissional' | 'pagador';
  selectedRowIds: string[];
  onConfirmRisk: (plantaoId: string) => void;
  onCreateInvite: (selection: {
    data: string;
    profissionalId?: string;
    pagadorId?: string;
  }) => void;
  onRemove: (plantao: PlantaoSemanaGestao) => void;
}) {
  const dias = diasDaSemana(semana.inicio);
  const byProfessional = visao === 'profissional';
  const rows = filterGridRows(semana, visao, selectedRowIds);

  if (rows.length === 0) {
    return (
      <div className="rounded-[14px] border border-dashed border-[var(--scale-border)] bg-white p-8 text-center text-sm text-[var(--scale-ink-soft)]">
        {byProfessional
          ? 'Nenhum cuidador disponível. Use o botão + na barra lateral para iniciar o cadastro.'
          : 'Nenhuma família ou pagador disponível. Use o botão + na barra lateral para iniciar o vínculo.'}
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <div className="scale-approved-week-grid">
        <div className="scale-approved-grid-row scale-approved-grid-head">
          <div className="scale-approved-grid-cell">{byProfessional ? 'Cuidador' : 'Cliente'}</div>
          {dias.map((dia) => (
            <div className="scale-approved-grid-cell text-center" key={dataParam(dia)}>
              <span className="block capitalize">{weekday.format(dia).replace('.', '')}</span>
              <span className="block font-mono text-[10px]">{shortDate.format(dia)}</span>
            </div>
          ))}
        </div>
        {rows.map((row) => {
          const rowId = row.id;
          const shifts = semana.plantoes.filter((item) => byProfessional
            ? item.profissionalId === rowId
            : item.pagadorId === rowId);
          const related = byProfessional ? semana.pagadores : semana.profissionais;
          return (
            <div className="scale-approved-grid-row" key={rowId}>
              <div className="scale-approved-grid-cell grid content-start gap-2">
                <strong className="text-sm">{row.nome}</strong>
                <div className="flex flex-wrap gap-1">
                  {related.map((item) => {
                    const counter = countersByPair(shifts, item.id);
                    if (counter.confirmed + counter.pending === 0) return null;
                    const label = byProfessional
                      ? displayPayerName(item as PagadorEscala)
                      : item.nome;
                    return <Counter confirmed={counter.confirmed} key={item.id} label={label} pending={counter.pending} />;
                  })}
                </div>
              </div>
              {dias.map((dia) => {
                const date = dataParam(dia);
                const dayShifts = shifts.filter((item) => item.dataLocal === date);
                const availableSpaces = semana.espacos.filter(
                  (item) => item.disponivel && item.dataLocal === date &&
                    (byProfessional || item.pagadorId === rowId),
                );
                return (
                  <div className="scale-approved-grid-cell scale-approved-day-cell" key={date}>
                    {dayShifts.map((plantao) => (
                      <ShiftTag
                        byProfessional={byProfessional}
                        key={plantao.id}
                        onConfirmRisk={onConfirmRisk}
                        onRemove={onRemove}
                        pagador={semana.pagadores.find((item) => item.id === plantao.pagadorId)}
                        plantao={plantao}
                        professionalName={semana.profissionais.find((item) => item.id === plantao.profissionalId)?.nome ?? 'Profissional'}
                      />
                    ))}
                    <button
                      aria-label={`Adicionar plantão em ${shortDate.format(dia)}`}
                      className="scale-approved-cell-add"
                      disabled={availableSpaces.length === 0}
                      title={availableSpaces.length === 0 ? 'Não há espaço vago gerado pela escala' : 'Novo plantão'}
                      type="button"
                      onClick={() => onCreateInvite({
                        data: date,
                        ...(byProfessional ? { profissionalId: rowId } : { pagadorId: rowId }),
                      })}
                    >
                      <Plus className="mx-auto size-3" />
                    </button>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function filterGridRows(
  semana: SemanaGestaoEscala,
  visao: 'profissional' | 'pagador',
  selectedRowIds: string[],
) {
  const source = visao === 'profissional' ? semana.profissionais : semana.pagadores;
  const selected = new Set(selectedRowIds);
  return [...source]
    .filter((item) => selected.size === 0 || selected.has(item.id))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}
