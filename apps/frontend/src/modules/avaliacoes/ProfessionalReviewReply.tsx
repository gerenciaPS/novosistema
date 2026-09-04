import type { AvaliacaoRecebida } from '@quero-cuidar/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { getApiErrorMessage } from '@/lib/auth-api';
import { formatDateTime } from '@/modules/plantoes/plantao-format';
import { responderAvaliacao } from './avaliacoes-api';

export function ProfessionalReviewReply({ avaliacao }: { avaliacao: AvaliacaoRecebida }) {
  const [resposta, setResposta] = useState('');
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: () => responderAvaliacao(avaliacao.id, { resposta }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['avaliacoes-recebidas'] }),
        queryClient.invalidateQueries({ queryKey: ['avaliacoes-publicas'] }),
      ]);
    },
  });

  if (avaliacao.respostaProfissional && avaliacao.respondidaEm) {
    return (
      <section className="rounded-md border border-border bg-surface/50 p-4">
        <h3 className="text-sm font-semibold">Resposta pública do profissional</h3>
        <p className="mt-2 whitespace-pre-wrap text-sm leading-6">
          {avaliacao.respostaProfissional}
        </p>
        <p className="mt-2 text-xs text-text-muted">
          Respondida em {formatDateTime(avaliacao.respondidaEm)}
        </p>
      </section>
    );
  }

  return (
    <form
      className="grid gap-3 rounded-md border border-border p-4"
      onSubmit={(event) => {
        event.preventDefault();
        mutation.mutate();
      }}
    >
      <label className="grid gap-2 text-sm font-medium">
        Responder publicamente
        <textarea
          className="min-h-24 rounded-md border border-border bg-bg p-3 font-normal"
          maxLength={1000}
          minLength={2}
          required
          value={resposta}
          onChange={(event) => setResposta(event.target.value)}
        />
      </label>
      <p className="text-xs text-text-muted">
        A resposta ficará visível no seu perfil público e não poderá ser editada.
      </p>
      <Button className="w-fit" disabled={mutation.isPending} size="sm" type="submit">
        {mutation.isPending ? 'Publicando...' : 'Publicar resposta'}
      </Button>
      {mutation.error && (
        <p className="text-sm text-danger" role="alert">
          {getApiErrorMessage(mutation.error, 'Não foi possível publicar a resposta.')}
        </p>
      )}
    </form>
  );
}
