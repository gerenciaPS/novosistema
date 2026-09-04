import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ContactRound, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Navigate } from 'react-router-dom';

import { Button } from '@/components/ui/button';
import { getApiErrorMessage } from '@/lib/auth-api';
import { useAuthStore } from '@/stores/auth-store';
import {
  criarContatoExterno,
  excluirContatoExterno,
  listarContatosExternos,
} from './notificacoes-api';

export function ExternalContactsPage() {
  const usuario = useAuthStore((state) => state.usuario);
  const queryClient = useQueryClient();
  const [form, setForm] = useState({ nome: '', telefone: '', parentesco: '' });
  const query = useQuery({ queryKey: ['contatos-externos'], queryFn: listarContatosExternos });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['contatos-externos'] });
  const criar = useMutation({
    mutationFn: criarContatoExterno,
    onSuccess: async () => {
      setForm({ nome: '', telefone: '', parentesco: '' });
      await refresh();
    },
  });
  const excluir = useMutation({ mutationFn: excluirContatoExterno, onSuccess: refresh });
  if (!usuario) return <Navigate replace to="/login" />;
  if (usuario.tipo !== 'familia') return <Navigate replace to="/painel" />;
  const error = query.error || criar.error || excluir.error;
  return (
    <div className="mx-auto grid max-w-3xl gap-6">
      <header className="border-b border-border pb-5">
        <p className="text-sm font-medium uppercase text-primary">Rede de apoio</p>
        <h2 className="mt-2 flex items-center gap-2 text-3xl font-semibold">
          <ContactRound className="size-7" />
          Contatos externos
        </h2>
        <p className="mt-2 text-text-muted">
          Ate 5 pessoas podem receber avisos criticos de check-in e intercorrencias.
        </p>
      </header>
      <form
        className="grid gap-3 rounded-lg border border-border p-4 sm:grid-cols-2"
        onSubmit={(event) => {
          event.preventDefault();
          criar.mutate({ ...form, receberCheckin: true, receberIntercorrencia: true });
        }}
      >
        <label className="grid gap-1 text-sm font-medium">
          Nome
          <input
            required
            className="min-h-11 rounded-md border border-border bg-bg px-3"
            value={form.nome}
            onChange={(event) => setForm({ ...form, nome: event.target.value })}
          />
        </label>
        <label className="grid gap-1 text-sm font-medium">
          Telefone com DDD
          <input
            required
            placeholder="+5531999999999"
            className="min-h-11 rounded-md border border-border bg-bg px-3"
            value={form.telefone}
            onChange={(event) => setForm({ ...form, telefone: event.target.value })}
          />
        </label>
        <label className="grid gap-1 text-sm font-medium">
          Parentesco
          <input
            className="min-h-11 rounded-md border border-border bg-bg px-3"
            value={form.parentesco}
            onChange={(event) => setForm({ ...form, parentesco: event.target.value })}
          />
        </label>
        <Button className="self-end" disabled={criar.isPending} type="submit">
          Adicionar contato
        </Button>
      </form>
      <section className="grid gap-3">
        {query.data?.map((contato) => (
          <article
            className="flex items-center justify-between gap-3 rounded-lg border border-border p-4"
            key={contato.id}
          >
            <div>
              <h3 className="font-semibold">{contato.nome}</h3>
              <p className="text-sm text-text-muted">
                {contato.telefone}
                {contato.parentesco ? ` · ${contato.parentesco}` : ''}
              </p>
            </div>
            <Button
              aria-label={`Excluir ${contato.nome}`}
              variant="danger"
              size="sm"
              disabled={excluir.isPending}
              onClick={() => excluir.mutate(contato.id)}
            >
              <Trash2 className="size-4" />
            </Button>
          </article>
        ))}
      </section>
      {error && (
        <p className="text-sm text-danger" role="alert">
          {getApiErrorMessage(error, 'Nao foi possivel atualizar os contatos.')}
        </p>
      )}
    </div>
  );
}
