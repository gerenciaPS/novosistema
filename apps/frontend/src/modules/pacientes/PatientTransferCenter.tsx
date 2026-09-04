import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRightLeft, Check, X } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { getApiErrorMessage } from '@/lib/auth-api';
import { useAuthStore } from '@/stores/auth-store';
import {
  cancelarTransferenciaPaciente,
  listarTransferenciasPaciente,
  responderTransferenciaPaciente,
} from './paciente-api';

const statusNames = {
  pendente: 'Pendente',
  aceita: 'Aceita',
  recusada: 'Recusada',
  cancelada: 'Cancelada',
  expirada: 'Expirada',
};

export function PatientTransferCenter() {
  const usuarioId = useAuthStore((state) => state.usuario?.id);
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ['pacientes-transferencias'],
    queryFn: listarTransferenciasPaciente,
  });
  const mutation = useMutation({
    mutationFn: ({ id, acao }: { id: string; acao: 'aceitar' | 'recusar' | 'cancelar' }) =>
      acao === 'cancelar'
        ? cancelarTransferenciaPaciente(id)
        : responderTransferenciaPaciente(id, acao === 'aceitar'),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['pacientes-transferencias'] }),
        queryClient.invalidateQueries({ queryKey: ['pacientes'] }),
      ]);
    },
  });
  if (!query.isLoading && !query.error && query.data?.length === 0) return null;

  return (
    <section className="grid gap-4 rounded-md border border-border p-4">
      <div className="flex items-center gap-2">
        <ArrowRightLeft aria-hidden="true" className="size-5 text-primary" />
        <h3 className="font-semibold">Transferencias de cuidado</h3>
      </div>
      {query.isLoading ? <p className="text-sm text-text-muted">Carregando...</p> : null}
      {query.error ? (
        <p className="text-sm text-danger" role="alert">
          {getApiErrorMessage(query.error, 'Nao foi possivel carregar as transferencias.')}
        </p>
      ) : null}
      {query.data?.map((item) => {
        const recebida = item.familiaDestinoId === usuarioId;
        return (
          <article className="grid gap-3 border-t border-border pt-3 first:border-0" key={item.id}>
            <div>
              <p className="font-medium">{item.pacienteNome}</p>
              <p className="text-sm text-text-muted">
                {recebida ? `Solicitada por ${item.familiaOrigemNome}` : 'Enviada por voce'} ·{' '}
                {statusNames[item.status]}
              </p>
              <p className="mt-1 text-sm">{item.motivo}</p>
              {item.status === 'pendente' ? (
                <p className="mt-1 text-xs text-text-muted">
                  Responder ate {new Date(item.expiraEm).toLocaleString('pt-BR')}
                </p>
              ) : null}
            </div>
            {item.status === 'pendente' ? (
              <div className="flex flex-wrap gap-2">
                {recebida ? (
                  <>
                    <Button
                      disabled={mutation.isPending}
                      onClick={() => mutation.mutate({ id: item.id, acao: 'aceitar' })}
                    >
                      <Check aria-hidden="true" className="size-4" /> Aceitar
                    </Button>
                    <Button
                      disabled={mutation.isPending}
                      variant="danger"
                      onClick={() => mutation.mutate({ id: item.id, acao: 'recusar' })}
                    >
                      <X aria-hidden="true" className="size-4" /> Recusar
                    </Button>
                  </>
                ) : (
                  <Button
                    disabled={mutation.isPending}
                    variant="outline"
                    onClick={() => mutation.mutate({ id: item.id, acao: 'cancelar' })}
                  >
                    Cancelar solicitacao
                  </Button>
                )}
              </div>
            ) : null}
          </article>
        );
      })}
      {mutation.error ? (
        <p className="text-sm text-danger" role="alert">
          {getApiErrorMessage(mutation.error, 'Nao foi possivel responder a transferencia.')}
        </p>
      ) : null}
    </section>
  );
}
