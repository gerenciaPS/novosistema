import { AtualizarProntuarioMinimoBodySchema } from '@quero-cuidar/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Save } from 'lucide-react';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useParams } from 'react-router-dom';

import type {
  AtualizarProntuarioMinimoBody,
  AtualizarProntuarioMinimoInput,
} from '@quero-cuidar/shared';
import { Button } from '@/components/ui/button';
import { getApiErrorMessage } from '@/lib/auth-api';
import { useAuthStore } from '@/stores/auth-store';
import { atualizarProntuarioMinimo, buscarProntuarioMinimo } from './presenca-api';

// A mesma tela atende edicao profissional e leitura dos demais participantes.
// eslint-disable-next-line complexity
export function ProntuarioMinimoPage() {
  const { id } = useParams();
  const usuario = useAuthStore((state) => state.usuario);
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ['plantoes', id, 'prontuario-minimo'],
    queryFn: () => buscarProntuarioMinimo(id!),
    enabled: Boolean(id),
  });
  const form = useForm<AtualizarProntuarioMinimoInput, unknown, AtualizarProntuarioMinimoBody>({
    resolver: zodResolver(AtualizarProntuarioMinimoBodySchema),
    defaultValues: { descricaoCuidado: '', intercorrencias: '', tarefasExecutadas: false },
  });
  useEffect(() => {
    if (!query.data || form.formState.isDirty) return;
    form.reset({
      descricaoCuidado: query.data.descricaoCuidado,
      intercorrencias: query.data.intercorrencias,
      tarefasExecutadas: query.data.tarefasExecutadas,
    });
  }, [form, query.data]);
  const mutation = useMutation({
    mutationFn: (input: AtualizarProntuarioMinimoBody) => atualizarProntuarioMinimo(id!, input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['plantoes', id, 'prontuario-minimo'] });
    },
  });

  if (!usuario) return <Navigate replace to="/login" />;
  if (!id) return <Navigate replace to="/plantoes" />;
  const somenteLeitura =
    query.data?.status === 'finalizado' || usuario.id !== query.data?.profissionalId;
  const erro = query.error || mutation.error;

  return (
    <div className="mx-auto grid max-w-3xl gap-6">
      <header className="grid gap-2 border-b border-border pb-5">
        <Link className="text-sm font-medium text-primary hover:underline" to={`/plantoes/${id}`}>
          Voltar ao plantao
        </Link>
        <p className="text-sm font-medium uppercase text-primary">Registro do cuidado</p>
        <h2 className="text-3xl font-semibold">Prontuario minimo</h2>
        <p className="text-text-muted">
          Este registro abre apos o check-in e e bloqueado definitivamente no check-out.
        </p>
      </header>
      {query.isLoading ? <p className="text-text-muted">Carregando prontuario...</p> : null}
      {erro ? (
        <p
          className="rounded-md border border-danger/30 bg-danger/10 p-3 text-sm text-danger"
          role="alert"
        >
          {getApiErrorMessage(erro, 'Nao foi possivel acessar o prontuario.')}
        </p>
      ) : null}
      {query.data ? (
        <form
          className="grid gap-5"
          onSubmit={form.handleSubmit((input) => mutation.mutate(input))}
        >
          <label className="grid gap-2">
            Descricao do cuidado realizado
            <textarea
              className="min-h-36 rounded-md border border-border bg-bg p-3"
              disabled={somenteLeitura}
              maxLength={5000}
              {...form.register('descricaoCuidado')}
            />
            {form.formState.errors.descricaoCuidado ? (
              <span className="text-sm text-danger">
                Descreva o cuidado em pelo menos 10 caracteres.
              </span>
            ) : null}
          </label>
          <label className="grid gap-2">
            Intercorrencias
            <textarea
              className="min-h-28 rounded-md border border-border bg-bg p-3"
              disabled={somenteLeitura}
              maxLength={4000}
              placeholder="Se nao houve, deixe em branco."
              {...form.register('intercorrencias')}
            />
          </label>
          <label className="flex min-h-11 items-center gap-3">
            <input
              disabled={somenteLeitura}
              type="checkbox"
              {...form.register('tarefasExecutadas')}
            />
            <span>Confirmo que executei as tarefas combinadas para este plantao.</span>
          </label>
          {!somenteLeitura ? (
            <Button className="w-full sm:w-auto" disabled={mutation.isPending} type="submit">
              <Save aria-hidden="true" className="size-4" />
              {mutation.isPending ? 'Salvando...' : 'Salvar prontuario'}
            </Button>
          ) : (
            <p className="rounded-md border border-border bg-surface p-3 text-sm">
              Prontuario finalizado e disponivel somente para leitura.
            </p>
          )}
        </form>
      ) : null}
    </div>
  );
}
