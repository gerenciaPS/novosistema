import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  DocumentoVerificacaoAdmin,
  RevisarDocumentoProfissionalBody,
} from '@quero-cuidar/shared';
import { Check, ExternalLink, FileCheck2, X } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { getApiErrorMessage } from '@/lib/auth-api';
import { listarVerificacoesProfissionais, revisarDocumentoProfissional } from './perfil-api';

const queryKey = ['verificacoes-profissionais'];
const documentLabels: Record<DocumentoVerificacaoAdmin['tipo'], string> = {
  identificacao_frente: 'Documento de identificação — frente',
  identificacao_verso: 'Documento de identificação — verso',
  comprovante_endereco: 'Comprovante de endereço',
  registro_profissional: 'Registro profissional',
  comprovante_formacao: 'Comprovante de formação',
  certificados_cursos: 'Cursos e certificados',
};
const statusLabels: Record<DocumentoVerificacaoAdmin['status'], string> = {
  em_analise: 'Em análise',
  aprovado: 'Aprovado',
  rejeitado: 'Rejeitado',
};

function statusClass(status: DocumentoVerificacaoAdmin['status']) {
  if (status === 'aprovado') return 'border-success/30 bg-success/10 text-success';
  if (status === 'rejeitado') return 'border-danger/30 bg-danger/10 text-danger';
  return 'border-warning/30 bg-warning/10 text-warning';
}

export function AdminProfessionalVerificationPage() {
  const queryClient = useQueryClient();
  const [rejection, setRejection] = useState<Record<string, string>>({});
  const query = useQuery({ queryKey, queryFn: listarVerificacoesProfissionais });
  const review = useMutation({
    mutationFn: ({ id, input }: { id: string; input: RevisarDocumentoProfissionalBody }) =>
      revisarDocumentoProfissional(id, input),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey }),
  });

  const pending = query.data?.filter((item) => item.status === 'em_analise').length ?? 0;
  const error = query.error ?? review.error;
  return (
    <div className="grid gap-6">
      <header className="border-b border-border pb-5">
        <p className="text-sm font-medium uppercase text-primary">Administração</p>
        <h2 className="mt-2 text-3xl font-semibold">Verificação profissional</h2>
        <p className="mt-2 max-w-3xl text-text-muted">
          Revise cada arquivo antes de liberar o profissional na busca. Há {pending} documento(s)
          aguardando análise.
        </p>
      </header>

      {error && (
        <p
          className="rounded-md border border-danger/30 bg-danger/10 p-3 text-sm text-danger"
          role="alert"
        >
          {getApiErrorMessage(error, 'Não foi possível concluir a revisão.')}
        </p>
      )}
      {query.isLoading && <p className="text-text-muted">Carregando documentos...</p>}
      {query.isSuccess && query.data.length === 0 && (
        <section className="rounded-lg border border-dashed border-border p-6">
          <FileCheck2 aria-hidden="true" className="size-7 text-primary" />
          <h3 className="mt-3 font-semibold">Nenhum documento enviado</h3>
          <p className="mt-1 text-sm text-text-muted">Os próximos envios aparecerão nesta fila.</p>
        </section>
      )}

      <div className="grid gap-4 xl:grid-cols-2">
        {query.data?.map((document) => (
          <article
            className="grid gap-4 rounded-lg border border-border bg-bg-elevated p-4"
            key={document.id}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="font-semibold">{document.profissionalNome}</h3>
                <p className="text-sm text-text-muted">
                  {document.profissionalEmail} · {document.profissionalTipo}
                </p>
              </div>
              <span
                className={`rounded-full border px-2 py-1 text-xs font-semibold ${statusClass(document.status)}`}
              >
                {statusLabels[document.status]}
              </span>
            </div>
            <div>
              <p className="font-medium">{documentLabels[document.tipo]}</p>
              <p className="mt-1 text-xs text-text-muted">
                Atualizado em {new Date(document.atualizadoEm).toLocaleString('pt-BR')}
              </p>
            </div>
            <Button asChild variant="outline">
              <a href={document.arquivoUrl} rel="noreferrer" target="_blank">
                <ExternalLink aria-hidden="true" className="size-4" />
                Abrir arquivo privado
              </a>
            </Button>
            {document.motivoRejeicao && (
              <p className="rounded-md border border-danger/30 bg-danger/10 p-3 text-sm text-danger">
                Motivo: {document.motivoRejeicao}
              </p>
            )}
            {document.status === 'em_analise' && (
              <div className="grid gap-3 border-t border-border pt-4">
                <label className="grid gap-2 text-sm font-medium">
                  Motivo, caso seja necessário rejeitar
                  <textarea
                    className="min-h-24 rounded-md border border-border bg-bg p-3"
                    value={rejection[document.id] ?? ''}
                    onChange={(event) =>
                      setRejection((current) => ({ ...current, [document.id]: event.target.value }))
                    }
                  />
                </label>
                <div className="flex flex-wrap gap-2">
                  <Button
                    disabled={review.isPending}
                    onClick={() =>
                      review.mutate({ id: document.id, input: { status: 'aprovado', motivo: '' } })
                    }
                  >
                    <Check aria-hidden="true" className="size-4" />
                    Aprovar
                  </Button>
                  <Button
                    disabled={review.isPending || (rejection[document.id]?.trim().length ?? 0) < 10}
                    variant="danger"
                    onClick={() =>
                      review.mutate({
                        id: document.id,
                        input: { status: 'rejeitado', motivo: rejection[document.id] ?? '' },
                      })
                    }
                  >
                    <X aria-hidden="true" className="size-4" />
                    Rejeitar
                  </Button>
                </div>
              </div>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}
