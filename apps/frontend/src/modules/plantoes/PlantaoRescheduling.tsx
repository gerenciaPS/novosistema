import type {
  Plantao,
  ReagendamentoPlantao,
  ReagendarPlantaoBody,
  Usuario,
} from '@quero-cuidar/shared';
import { CalendarClock, Check, X } from 'lucide-react';
import { useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';

import { formatDateTime } from './plantao-format';

const statusLabel: Record<ReagendamentoPlantao['status'], string> = {
  pendente: 'Aguardando profissional',
  aceita: 'Aceito',
  recusada: 'Recusado',
  expirada: 'Expirado',
};

interface Props {
  plantao: Plantao;
  usuario: Usuario;
  reagendamentos: ReagendamentoPlantao[];
  isPending: boolean;
  onPropor: (input: ReagendarPlantaoBody) => void;
  onAceitar: (solicitacaoId: string) => void;
  onRecusar: (solicitacaoId: string) => void;
}

function podePropor(
  plantao: Plantao,
  usuario: Usuario,
  pendente: ReagendamentoPlantao | undefined,
) {
  return (
    usuario.tipo === 'familia' &&
    plantao.status === 'agendado' &&
    new Date(plantao.inicio) > new Date() &&
    !pendente
  );
}

function podeResponder(
  plantao: Plantao,
  usuario: Usuario,
  pendente: ReagendamentoPlantao | undefined,
) {
  return usuario.tipo !== 'familia' && plantao.profissionalId === usuario.id && Boolean(pendente);
}

export function PlantaoRescheduling({
  plantao,
  usuario,
  reagendamentos,
  isPending,
  onPropor,
  onAceitar,
  onRecusar,
}: Props) {
  const [novoInicio, setNovoInicio] = useState('');
  const pendente = reagendamentos.find((item) => item.status === 'pendente');
  const canPropose = podePropor(plantao, usuario, pendente);
  const canRespond = podeResponder(plantao, usuario, pendente);
  const fimCalculado = useMemo(() => {
    if (!novoInicio) return null;
    const inicio = new Date(novoInicio);
    if (Number.isNaN(inicio.getTime())) return null;
    return new Date(inicio.getTime() + plantao.duracaoHoras * 3_600_000);
  }, [novoInicio, plantao.duracaoHoras]);

  const submit = () => {
    if (!fimCalculado) return;
    onPropor({
      inicioProposto: new Date(novoInicio).toISOString(),
      fimProposto: fimCalculado.toISOString(),
    });
  };

  if (!canPropose && !canRespond && reagendamentos.length === 0) return null;

  return (
    <section
      className="grid gap-4 border-y border-border py-5"
      aria-labelledby="reagendamento-title"
    >
      <div>
        <h3 className="flex items-center gap-2 font-semibold" id="reagendamento-title">
          <CalendarClock aria-hidden="true" className="size-5" />
          Reagendamento
        </h3>
        <p className="mt-1 text-sm text-text-muted">
          O periodo atual so muda depois do aceite do profissional. O valor e a duracao sao
          mantidos.
        </p>
      </div>

      {canPropose && (
        <div className="grid gap-3 sm:max-w-md">
          <label className="grid gap-1 text-sm font-medium">
            Novo inicio
            <input
              className="min-h-11 rounded-md border border-border bg-bg px-3 py-2"
              min={new Date(Date.now() + 60_000).toISOString().slice(0, 16)}
              type="datetime-local"
              value={novoInicio}
              onChange={(event) => setNovoInicio(event.target.value)}
            />
          </label>
          {fimCalculado && (
            <p className="text-sm text-text-muted">
              Fim calculado: {formatDateTime(fimCalculado.toISOString())}
            </p>
          )}
          <Button disabled={!fimCalculado || isPending} onClick={submit}>
            Propor novo horario
          </Button>
        </div>
      )}

      {canRespond && pendente && (
        <article className="grid gap-3 rounded-md border border-border p-4">
          <div>
            <p className="font-medium">Novo periodo proposto</p>
            <p className="mt-1 text-sm text-text-muted">
              {formatDateTime(pendente.inicioProposto)} ate {formatDateTime(pendente.fimProposto)}
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button disabled={isPending} onClick={() => onAceitar(pendente.id)}>
              <Check aria-hidden="true" className="size-4" />
              Aceitar novo horario
            </Button>
            <Button disabled={isPending} variant="outline" onClick={() => onRecusar(pendente.id)}>
              <X aria-hidden="true" className="size-4" />
              Manter horario atual
            </Button>
          </div>
        </article>
      )}

      {reagendamentos.length > 0 && (
        <div className="grid gap-2">
          <h4 className="text-sm font-semibold">Historico</h4>
          {reagendamentos.map((item) => (
            <p className="text-sm text-text-muted" key={item.id}>
              {statusLabel[item.status]} · {formatDateTime(item.inicioProposto)} ate{' '}
              {formatDateTime(item.fimProposto)}
            </p>
          ))}
        </div>
      )}
    </section>
  );
}
