import type {
  Plantao,
  SeriePlantao,
  SolicitarRecorrenciaPlantaoBody,
  Usuario,
} from '@quero-cuidar/shared';
import { CalendarRange, Check, X } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';

import { Button } from '@/components/ui/button';

import { formatDateTime } from './plantao-format';

interface Props {
  plantao: Plantao;
  usuario: Usuario;
  serie: SeriePlantao | null;
  isPending: boolean;
  onPropor: (input: SolicitarRecorrenciaPlantaoBody) => void;
  onAceitar: (serieId: string) => void;
  onRecusar: (serieId: string) => void;
}

function familiaPodePropor(plantao: Plantao, usuario: Usuario, serie: SeriePlantao | null) {
  return (
    usuario.tipo === 'familia' &&
    plantao.status === 'agendado' &&
    new Date(plantao.inicio) > new Date() &&
    !plantao.serieId &&
    !serie
  );
}

function profissionalPodeResponder(serie: SeriePlantao | null, usuario: Usuario) {
  return (
    serie?.status === 'pendente' &&
    usuario.tipo !== 'familia' &&
    serie.profissionalId === usuario.id
  );
}

function serieTerminada(serie: SeriePlantao | null) {
  return Boolean(serie && ['recusada', 'expirada'].includes(serie.status));
}

function deveExibir(canPropose: boolean, serie: SeriePlantao | null) {
  return canPropose || Boolean(serie);
}

function bloquearProposta(isPending: boolean, totalOcorrencias: number) {
  return isPending || totalOcorrencias < 2 || totalOcorrencias > 12;
}

export function PlantaoRecurrence({
  plantao,
  usuario,
  serie,
  isPending,
  onPropor,
  onAceitar,
  onRecusar,
}: Props) {
  const [intervaloDias, setIntervaloDias] = useState<7 | 14 | 28>(7);
  const [totalOcorrencias, setTotalOcorrencias] = useState(4);
  const canPropose = familiaPodePropor(plantao, usuario, serie);
  const canRespond = profissionalPodeResponder(serie, usuario);

  if (!deveExibir(canPropose, serie)) return null;

  return (
    <section className="grid gap-4 border-y border-border py-5" aria-labelledby="recorrencia-title">
      <div>
        <h3 className="flex items-center gap-2 font-semibold" id="recorrencia-title">
          <CalendarRange aria-hidden="true" className="size-5" />
          Serie recorrente
        </h3>
        <p className="mt-1 text-sm text-text-muted">
          Serie finita com o mesmo paciente, profissional, duracao e valores. Novas ocorrencias so
          nascem depois do aceite profissional.
        </p>
      </div>

      {canPropose && (
        <div className="grid gap-3 sm:max-w-md sm:grid-cols-2">
          <label className="grid gap-1 text-sm font-medium">
            Repetir
            <select
              className="min-h-11 rounded-md border border-border bg-bg px-3 py-2"
              value={intervaloDias}
              onChange={(event) => setIntervaloDias(Number(event.target.value) as 7 | 14 | 28)}
            >
              <option value={7}>Toda semana</option>
              <option value={14}>A cada 2 semanas</option>
              <option value={28}>A cada 4 semanas</option>
            </select>
          </label>
          <label className="grid gap-1 text-sm font-medium">
            Total de plantoes
            <input
              className="min-h-11 rounded-md border border-border bg-bg px-3 py-2"
              max={12}
              min={2}
              type="number"
              value={totalOcorrencias}
              onChange={(event) => setTotalOcorrencias(Number(event.target.value))}
            />
          </label>
          <Button
            className="sm:col-span-2"
            disabled={bloquearProposta(isPending, totalOcorrencias)}
            onClick={() => onPropor({ intervaloDias, totalOcorrencias })}
          >
            Propor serie ao profissional
          </Button>
        </div>
      )}

      {serie?.status === 'pendente' && (
        <div className="grid gap-3 rounded-md border border-border p-4">
          <p className="text-sm text-text-muted">
            Proposta: {serie.totalOcorrencias} plantoes, a cada {serie.intervaloDias} dias.
          </p>
          {canRespond ? (
            <div className="flex flex-wrap gap-3">
              <Button disabled={isPending} onClick={() => onAceitar(serie.id)}>
                <Check aria-hidden="true" className="size-4" />
                Aceitar serie
              </Button>
              <Button disabled={isPending} variant="outline" onClick={() => onRecusar(serie.id)}>
                <X aria-hidden="true" className="size-4" />
                Recusar serie
              </Button>
            </div>
          ) : (
            <p className="text-sm font-medium">Aguardando resposta do profissional.</p>
          )}
        </div>
      )}

      {serie?.status === 'ativa' && (
        <div className="grid gap-2">
          <p className="text-sm font-medium">Serie ativa · {serie.totalOcorrencias} ocorrencias</p>
          <div className="divide-y divide-border border-y border-border">
            {serie.ocorrencias.map((item) => (
              <Link
                className="flex min-h-11 items-center justify-between gap-3 py-3 text-sm hover:text-primary"
                key={item.plantaoId}
                to={`/plantoes/${item.plantaoId}`}
              >
                <span>
                  Plantao {item.numero} · {formatDateTime(item.inicio)}
                </span>
                <span className="text-text-muted">{item.status}</span>
              </Link>
            ))}
          </div>
          <p className="text-xs text-text-muted">
            Cancelamentos e pagamentos continuam individuais por plantao.
          </p>
        </div>
      )}

      {serie && serieTerminada(serie) && (
        <p className="text-sm text-text-muted">
          Esta proposta de serie foi {serie.status === 'recusada' ? 'recusada' : 'expirada'} e nao
          criou novos plantoes.
        </p>
      )}
    </section>
  );
}
