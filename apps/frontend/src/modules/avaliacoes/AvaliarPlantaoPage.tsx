import { useMutation, useQuery } from '@tanstack/react-query';
import { CheckCircle2, LockKeyhole } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';

import { Button } from '@/components/ui/button';
import { getApiErrorMessage } from '@/lib/auth-api';
import { buscarPlantao } from '@/modules/plantoes/plantao-api';
import { useAuthStore } from '@/stores/auth-store';
import { criarAvaliacao } from './avaliacoes-api';
import { ScoreStars } from './ScoreStars';

export function AvaliarPlantaoPage() {
  const { id } = useParams();
  const usuario = useAuthStore((state) => state.usuario);
  const [nota, setNota] = useState(5);
  const [comentarioPublico, setComentarioPublico] = useState('');
  const [comentarioPrivado, setComentarioPrivado] = useState('');
  const plantaoQuery = useQuery({
    queryKey: ['plantoes', id],
    queryFn: () => buscarPlantao(id!),
    enabled: Boolean(id),
  });
  const mutation = useMutation({
    mutationFn: () => criarAvaliacao(id!, { nota, comentarioPublico, comentarioPrivado }),
  });

  if (!usuario) return <Navigate replace to="/login" />;
  if (!id) return <Navigate replace to="/plantoes" />;

  function submit(event: FormEvent) {
    event.preventDefault();
    mutation.mutate();
  }

  if (mutation.isSuccess) {
    return (
      <section className="grid justify-items-start gap-4">
        <CheckCircle2 aria-hidden="true" className="size-10 text-success" />
        <h2 className="text-3xl font-semibold">Avaliacao registrada</h2>
        <p className="max-w-2xl text-text-muted">
          Obrigado. Sua avaliacao ajuda a construir relacoes mais transparentes no Quero Cuidar.
        </p>
        <Button asChild>
          <Link to={`/plantoes/${id}`}>Voltar ao plantao</Link>
        </Button>
      </section>
    );
  }

  return (
    <div className="grid max-w-3xl gap-6">
      <header className="border-b border-border pb-5">
        <p className="text-sm font-medium uppercase text-primary">Depois do cuidado</p>
        <h2 className="mt-2 text-3xl font-semibold">Avaliar plantao</h2>
        <p className="mt-2 text-text-muted">
          Conte como foi a experiencia. A avaliacao fica disponivel depois do plantao finalizado e
          pagamento confirmado.
        </p>
      </header>
      {plantaoQuery.isLoading && <p className="text-text-muted">Carregando plantao...</p>}
      <form className="grid gap-5" onSubmit={submit}>
        <label className="grid gap-2 font-medium">
          Nota de 0 a 5
          <input
            aria-label="Nota de 0 a 5"
            className="min-h-11 max-w-40 rounded-md border border-border bg-bg px-3"
            max="5"
            min="0"
            required
            step="0.1"
            type="number"
            value={nota}
            onChange={(event) => setNota(Number(event.target.value))}
          />
          <span className="text-sm">
            <ScoreStars score={nota} />
          </span>
        </label>
        <label className="grid gap-2 font-medium">
          Comentario publico (opcional)
          <textarea
            aria-label="Comentario publico (opcional)"
            className="min-h-28 rounded-md border border-border bg-bg p-3 font-normal"
            maxLength={1000}
            value={comentarioPublico}
            onChange={(event) => setComentarioPublico(event.target.value)}
          />
          <span className="text-xs font-normal text-text-muted">
            Pode aparecer no perfil profissional. Nao inclua dados de saude.
          </span>
        </label>
        <label className="grid gap-2 font-medium">
          Comentario privado (opcional)
          <textarea
            aria-label="Comentario privado (opcional)"
            className="min-h-28 rounded-md border border-border bg-bg p-3 font-normal"
            maxLength={2000}
            value={comentarioPrivado}
            onChange={(event) => setComentarioPrivado(event.target.value)}
          />
        </label>
        <div className="flex items-start gap-3 rounded-md border border-info/30 bg-info/10 p-4 text-sm">
          <LockKeyhole aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-info" />O
          comentario privado nao aparece na listagem publica.
        </div>
        {mutation.error && (
          <p
            className="rounded-md border border-danger/30 bg-danger/10 p-3 text-sm text-danger"
            role="alert"
          >
            {getApiErrorMessage(mutation.error, 'Nao foi possivel registrar a avaliacao.')}
          </p>
        )}
        <div className="flex flex-col gap-3 sm:flex-row">
          <Button
            disabled={mutation.isPending || plantaoQuery.data?.status !== 'finalizado'}
            type="submit"
          >
            {mutation.isPending ? 'Enviando...' : 'Enviar avaliacao'}
          </Button>
          <Button asChild variant="ghost">
            <Link to={`/plantoes/${id}`}>Voltar</Link>
          </Button>
        </div>
      </form>
    </div>
  );
}
