import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck, Settings } from 'lucide-react';
import { Link, Navigate } from 'react-router-dom';

import { Button } from '@/components/ui/button';
import { getApiErrorMessage } from '@/lib/auth-api';
import { useAuthStore } from '@/stores/auth-store';
import { listarNotificacoes, marcarNotificacaoLida, marcarTodasLidas } from './notificacoes-api';

export function NotificacoesPage() {
  const usuario = useAuthStore((state) => state.usuario);
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ['notificacoes'], queryFn: () => listarNotificacoes() });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['notificacoes'] });
  const marcar = useMutation({ mutationFn: marcarNotificacaoLida, onSuccess: refresh });
  const marcarTodas = useMutation({ mutationFn: marcarTodasLidas, onSuccess: refresh });
  if (!usuario) return <Navigate replace to="/login" />;

  return (
    <div className="grid gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-5">
        <div>
          <p className="text-sm font-medium uppercase text-primary">Central</p>
          <h2 className="mt-2 flex items-center gap-2 text-3xl font-semibold">
            <Bell className="size-7" /> Notificacoes
          </h2>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline">
            <Link to="/configuracoes/notificacoes">
              <Settings className="size-4" />
              Preferencias
            </Link>
          </Button>
          <Button disabled={marcarTodas.isPending} onClick={() => marcarTodas.mutate()}>
            <CheckCheck className="size-4" /> Marcar todas como lidas
          </Button>
        </div>
      </header>
      {query.isLoading && <p className="text-text-muted">Carregando notificacoes...</p>}
      {query.data?.length === 0 && (
        <p className="rounded-md border border-dashed border-border p-6 text-text-muted">
          Nenhuma notificacao por aqui.
        </p>
      )}
      <section className="grid gap-3">
        {query.data?.map((item) => (
          <article
            className={`grid gap-2 rounded-lg border p-4 ${item.lidaEm ? 'border-border bg-surface/40' : 'border-primary/40 bg-primary/5'}`}
            key={item.id}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="font-semibold">{item.titulo}</h3>
                <p className="mt-1 text-sm text-text-muted">
                  {new Date(item.criadaEm).toLocaleString('pt-BR')}
                </p>
              </div>
              {!item.lidaEm && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={marcar.isPending}
                  onClick={() => marcar.mutate(item.id)}
                >
                  Marcar como lida
                </Button>
              )}
            </div>
            <p>{item.mensagem}</p>
            {item.plantaoId && (
              <Link
                className="text-sm font-medium text-primary hover:underline"
                to={`/plantoes/${item.plantaoId}`}
              >
                Ver plantao
              </Link>
            )}
          </article>
        ))}
      </section>
      {(query.error || marcar.error || marcarTodas.error) && (
        <p className="text-sm text-danger" role="alert">
          {getApiErrorMessage(
            query.error || marcar.error || marcarTodas.error,
            'Nao foi possivel atualizar as notificacoes.',
          )}
        </p>
      )}
    </div>
  );
}
