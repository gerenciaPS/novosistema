import type { InteressePlantao } from '@quero-cuidar/shared';
import { Check } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface Props {
  interessados?: InteressePlantao[];
  loading: boolean;
  pending: boolean;
  onSelect: (profissionalId: string) => void;
}

export function PlantaoInterestedList({ interessados, loading, pending, onSelect }: Props) {
  return (
    <section className="grid gap-3 border-y border-border py-5">
      <h3 className="font-semibold">Interessados</h3>
      {loading && <p className="text-sm text-text-muted">Carregando interessados...</p>}
      {interessados?.length === 0 && (
        <p className="text-sm text-text-muted">Nenhum profissional manifestou interesse.</p>
      )}
      <div className="divide-y divide-border border-y border-border">
        {interessados?.map((interesse) => (
          <article
            className="grid gap-3 py-4 sm:grid-cols-[1fr_auto] sm:items-center"
            key={interesse.id}
          >
            <div>
              <h4 className="font-medium">
                {interesse.profissionalNome ?? interesse.profissionalId}
              </h4>
              <p className="mt-1 text-sm text-text-muted">
                {interesse.status} · {interesse.mensagem || 'Sem mensagem'}
              </p>
            </div>
            <Button
              disabled={pending || interesse.status !== 'manifestado'}
              variant="outline"
              onClick={() => onSelect(interesse.profissionalId)}
            >
              <Check aria-hidden="true" className="size-4" />
              Selecionar
            </Button>
          </article>
        ))}
      </div>
    </section>
  );
}
