import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ShieldCheck, UserPlus, UserX } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Navigate } from 'react-router-dom';

import { Button } from '@/components/ui/button';
import { getApiErrorMessage } from '@/lib/auth-api';
import { useAuthStore } from '@/stores/auth-store';
import {
  atualizarCompartilhamentoGestor,
  criarVinculoGestor,
  listarVinculosGestor,
  revogarVinculoGestor,
} from './gestao-escala-api';

const queryKey = ['vinculos-gestor-escala'];

export function CompartilhamentoGestorPage() {
  const usuario = useAuthStore((state) => state.usuario);
  const queryClient = useQueryClient();
  const [gestorEmail, setGestorEmail] = useState('');
  const vinculos = useQuery({ queryKey, queryFn: listarVinculosGestor });
  const criar = useMutation({
    mutationFn: criarVinculoGestor,
    onSuccess: () => {
      setGestorEmail('');
      void queryClient.invalidateQueries({ queryKey });
    },
  });
  const compartilhar = useMutation({
    mutationFn: (input: {
      vinculoId: string;
      categoria: 'contato_endereco' | 'preferencias_rotina';
      habilitado: boolean;
    }) => atualizarCompartilhamentoGestor(input.vinculoId, input),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey }),
  });
  const revogar = useMutation({
    mutationFn: revogarVinculoGestor,
    onSuccess: () => void queryClient.invalidateQueries({ queryKey }),
  });

  if (!usuario) return <Navigate replace to="/login" />;
  if (usuario.tipo !== 'familia') return <Navigate replace to="/painel" />;

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    criar.mutate({ gestorEmail });
  }

  const ativos = vinculos.data?.filter((item) => item.status === 'ativo') ?? [];
  const error = vinculos.error ?? criar.error ?? compartilhar.error ?? revogar.error;

  return (
    <div className="grid gap-6">
      <header className="border-b border-border pb-5">
        <p className="text-sm font-medium uppercase text-primary">Privacidade</p>
        <h2 className="mt-2 text-3xl font-semibold">Compartilhamento com gestores</h2>
        <p className="mt-2 max-w-3xl text-text-muted">
          As duas categorias começam desligadas. O gestor somente acessará o que você autorizar aqui.
        </p>
      </header>

      <form className="grid gap-3 rounded-lg border border-border bg-bg-elevated p-4 md:grid-cols-[1fr_auto] md:items-end" onSubmit={handleSubmit}>
        <label className="grid gap-2 text-sm font-medium" htmlFor="gestor-email">
          Email do gestor convidado pela plataforma
          <input
            className="min-h-11 rounded-md border border-border bg-bg px-3"
            id="gestor-email"
            required
            type="email"
            value={gestorEmail}
            onChange={(event) => setGestorEmail(event.target.value)}
          />
        </label>
        <Button disabled={criar.isPending} type="submit">
          <UserPlus aria-hidden="true" className="size-4" />
          Vincular gestor
        </Button>
      </form>

      {error && (
        <p className="rounded-md border border-danger/30 bg-danger/10 p-3 text-sm text-danger" role="alert">
          {getApiErrorMessage(error, 'Não foi possível atualizar o compartilhamento.')}
        </p>
      )}

      <section className="grid gap-3">
        {vinculos.isLoading && <p className="text-text-muted">Carregando gestores...</p>}
        {!vinculos.isLoading && ativos.length === 0 && (
          <p className="rounded-lg border border-dashed border-border p-6 text-text-muted">
            Nenhum gestor está vinculado à sua família.
          </p>
        )}
        {ativos.map((vinculo) => (
          <article className="grid gap-4 rounded-lg border border-border bg-bg-elevated p-4" key={vinculo.id}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="font-semibold">{vinculo.gestorNome}</h3>
                <p className="text-sm text-text-muted">{vinculo.gestorEmail}</p>
              </div>
              <Button
                disabled={revogar.isPending}
                type="button"
                variant="outline"
                onClick={() => revogar.mutate(vinculo.id)}
              >
                <UserX aria-hidden="true" className="size-4" />
                Revogar vínculo
              </Button>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              <label className="flex items-start gap-3 rounded-md border border-border p-3">
                <input
                  checked={vinculo.contatoEndereco}
                  className="mt-1 size-4"
                  type="checkbox"
                  onChange={(event) =>
                    compartilhar.mutate({
                      vinculoId: vinculo.id,
                      categoria: 'contato_endereco',
                      habilitado: event.target.checked,
                    })
                  }
                />
                <span><strong>Contato e endereço</strong><span className="mt-1 block text-sm text-text-muted">Telefone e localização necessários para organizar a assistência.</span></span>
              </label>
              <label className="flex items-start gap-3 rounded-md border border-border p-3">
                <input
                  checked={vinculo.preferenciasRotina}
                  className="mt-1 size-4"
                  type="checkbox"
                  onChange={(event) =>
                    compartilhar.mutate({
                      vinculoId: vinculo.id,
                      categoria: 'preferencias_rotina',
                      habilitado: event.target.checked,
                    })
                  }
                />
                <span><strong>Preferências e rotina de cuidado</strong><span className="mt-1 block text-sm text-text-muted">Informações operacionais sobre as necessidades da pessoa assistida.</span></span>
              </label>
            </div>
            <p className="flex items-center gap-2 text-xs text-text-muted">
              <ShieldCheck aria-hidden="true" className="size-4" />
              Toda concessão ou revogação é registrada com data, hora e usuário responsável.
            </p>
          </article>
        ))}
      </section>
    </div>
  );
}
