import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Clock3, X } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { getApiErrorMessage } from '@/lib/auth-api';
import { listarSolicitacoesPresenca, responderSolicitacaoPresenca } from './presenca-api';

export function SolicitacoesPresencaPanel({ plantaoId }: { plantaoId: string }) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ['plantoes', plantaoId, 'solicitacoes-presenca'],
    queryFn: () => listarSolicitacoesPresenca(plantaoId),
  });
  const mutation = useMutation({
    mutationFn: ({ id, aprovar }: { id: string; aprovar: boolean }) =>
      responderSolicitacaoPresenca(id, aprovar),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['plantoes'] });
    },
  });
  const visiveis =
    query.data?.filter((item) => item.status === 'pendente' || item.status === 'expirada') ?? [];
  if (!query.isLoading && visiveis.length === 0 && !query.error) return null;
  return (
    <section className="grid gap-4 border-y border-border py-5">
      <div className="flex items-center gap-2">
        <Clock3 aria-hidden="true" className="size-5 text-warning" />
        <h3 className="font-semibold">Solicitacoes excepcionais</h3>
      </div>
      {query.isLoading ? (
        <p className="text-sm text-text-muted">Carregando solicitacoes...</p>
      ) : null}
      {query.error ? (
        <p className="text-sm text-danger" role="alert">
          {getApiErrorMessage(query.error, 'Nao foi possivel carregar as solicitacoes.')}
        </p>
      ) : null}
      {visiveis.map((item) => (
        <article
          className={`grid gap-3 rounded-md border p-4 ${
            item.status === 'pendente'
              ? 'border-warning/30 bg-warning/10'
              : 'border-border bg-surface-subtle'
          }`}
          key={item.id}
        >
          <div>
            <h4 className="font-medium">
              {item.tipo === 'checkin' ? 'Check-in' : 'Check-out'} fora da janela
            </h4>
            <p className="mt-1 text-sm text-text-muted">{item.motivo}</p>
            <p className="mt-1 text-xs text-text-muted">
              Distancia registrada: {Math.round(item.distanciaMetros)} m
            </p>
            <p className="mt-1 text-xs font-medium text-text-muted">
              {item.status === 'pendente'
                ? `Responder ate ${new Date(item.expiraEm).toLocaleString('pt-BR')}`
                : 'Prazo encerrado. O profissional deve enviar uma nova solicitacao.'}
            </p>
            {item.status === 'pendente' && item.lembreteEnviadoEm ? (
              <p className="mt-1 text-xs text-warning">Lembrete de resposta enviado.</p>
            ) : null}
          </div>
          {item.status === 'pendente' ? (
            <div className="flex flex-wrap gap-3">
              <Button
                disabled={mutation.isPending}
                onClick={() => mutation.mutate({ id: item.id, aprovar: true })}
              >
                <Check aria-hidden="true" className="size-4" />
                Aprovar
              </Button>
              <Button
                disabled={mutation.isPending}
                variant="danger"
                onClick={() => mutation.mutate({ id: item.id, aprovar: false })}
              >
                <X aria-hidden="true" className="size-4" />
                Recusar
              </Button>
            </div>
          ) : null}
        </article>
      ))}
      {mutation.error ? (
        <p className="text-sm text-danger" role="alert">
          {getApiErrorMessage(mutation.error, 'Nao foi possivel responder a solicitacao.')}
        </p>
      ) : null}
    </section>
  );
}
