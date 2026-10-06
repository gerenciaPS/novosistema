import { AlertTriangle, X } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';

interface Props {
  isPending: boolean;
  onConfirm: (motivo: string) => void;
}

export function PlantaoProfessionalCancellation({ isPending, onConfirm }: Props) {
  const [open, setOpen] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const valid = motivo.trim().length >= 10 && confirmed;

  if (!open) {
    return (
      <section className="rounded-lg border border-danger/30 bg-danger/5 p-4">
        <h3 className="font-semibold">Não poderá cumprir este plantão?</h3>
        <p className="mt-1 text-sm text-text">
          Avise a família o quanto antes para que ela possa reorganizar a cobertura.
        </p>
        <Button className="mt-3" variant="danger" onClick={() => setOpen(true)}>
          <X aria-hidden="true" className="size-4" />
          Solicitar cancelamento
        </Button>
      </section>
    );
  }

  return (
    <section className="grid gap-4 rounded-lg border border-danger/40 bg-danger/5 p-4">
      <div className="flex items-start gap-3">
        <AlertTriangle aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-danger" />
        <div>
          <h3 className="font-semibold text-danger">Confirmar desistência</h3>
          <p className="mt-1 text-sm text-text">
            A família será notificada, o plantão será cancelado para você e o horário voltará a
            precisar de cobertura. A antecedência e o motivo ficarão registrados.
          </p>
        </div>
      </div>
      <div className="grid gap-2 text-sm font-medium">
        <label htmlFor="motivo-desistencia">Motivo</label>
        <textarea
          id="motivo-desistencia"
          aria-describedby="motivo-desistencia-ajuda"
          className="min-h-28 rounded-md border border-border bg-bg p-3 font-normal"
          maxLength={1000}
          placeholder="Explique o imprevisto para a família"
          value={motivo}
          onChange={(event) => setMotivo(event.target.value)}
        />
        <span id="motivo-desistencia-ajuda" className="font-normal text-text">
          Mínimo de 10 caracteres.
        </span>
      </div>
      <label className="flex items-start gap-3 text-sm">
        <input
          className="mt-1 size-4 accent-danger"
          checked={confirmed}
          type="checkbox"
          onChange={(event) => setConfirmed(event.target.checked)}
        />
        Confirmo que não poderei cumprir o plantão e estou ciente das regras contratuais e de
        reputação aplicáveis.
      </label>
      <div className="flex flex-wrap gap-3">
        <Button disabled={!valid || isPending} variant="danger" onClick={() => onConfirm(motivo)}>
          {isPending ? 'Registrando...' : 'Confirmar desistência'}
        </Button>
        <Button disabled={isPending} variant="outline" onClick={() => setOpen(false)}>
          Voltar
        </Button>
      </div>
    </section>
  );
}
