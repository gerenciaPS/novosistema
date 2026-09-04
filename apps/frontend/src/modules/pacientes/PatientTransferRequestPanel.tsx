import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowRightLeft } from 'lucide-react';
import { useState, type FormEvent } from 'react';

import { Button } from '@/components/ui/button';
import { getApiErrorMessage } from '@/lib/auth-api';
import { solicitarTransferenciaPaciente } from './paciente-api';

export function PatientTransferRequestPanel({ pacienteId }: { pacienteId: string }) {
  const queryClient = useQueryClient();
  const [aberto, setAberto] = useState(false);
  const [emailDestino, setEmailDestino] = useState('');
  const [motivo, setMotivo] = useState('');
  const mutation = useMutation({
    mutationFn: () => solicitarTransferenciaPaciente(pacienteId, { emailDestino, motivo }),
    onSuccess: async () => {
      setAberto(false);
      setEmailDestino('');
      setMotivo('');
      await queryClient.invalidateQueries({ queryKey: ['pacientes-transferencias'] });
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    mutation.mutate();
  }

  return (
    <section className="grid gap-3 border-t border-border pt-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-semibold">Transferencia de cuidado</h3>
          <p className="mt-1 text-sm text-text-muted">
            A outra familia precisa aceitar em ate 7 dias.
          </p>
        </div>
        <Button type="button" variant="outline" onClick={() => setAberto((value) => !value)}>
          <ArrowRightLeft aria-hidden="true" className="size-4" />
          {aberto ? 'Fechar' : 'Solicitar transferencia'}
        </Button>
      </div>
      {aberto ? (
        <form className="grid gap-4 rounded-md border border-border p-4" onSubmit={submit}>
          <label className="grid gap-1 text-sm font-medium">
            Email da familia de destino
            <input
              required
              className="rounded-md border border-border bg-background px-3 py-2 font-normal"
              type="email"
              value={emailDestino}
              onChange={(event) => setEmailDestino(event.target.value)}
            />
          </label>
          <label className="grid gap-1 text-sm font-medium">
            Motivo da transferencia
            <textarea
              required
              className="min-h-24 rounded-md border border-border bg-background px-3 py-2 font-normal"
              minLength={10}
              maxLength={500}
              value={motivo}
              onChange={(event) => setMotivo(event.target.value)}
            />
          </label>
          <p className="text-xs text-text-muted">
            Antes de enviar, remova fotos do cadastro e dos materiais e conclua ou cancele plantoes
            operacionais. Medicoes e materiais acompanham o cadastro; atendimentos anteriores
            permanecem no historico contratual da familia de origem.
          </p>
          <Button disabled={mutation.isPending} type="submit">
            Enviar solicitacao
          </Button>
          {mutation.error ? (
            <p className="text-sm text-danger" role="alert">
              {getApiErrorMessage(mutation.error, 'Nao foi possivel solicitar a transferencia.')}
            </p>
          ) : null}
        </form>
      ) : null}
    </section>
  );
}
