import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PackageMinus } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { getApiErrorMessage } from '@/lib/auth-api';
import { consumirMaterial, listarMateriais } from './materiais-api';

export function MaterialConsumptionPanel({
  pacienteId,
  plantaoId,
}: {
  pacienteId: string;
  plantaoId: string;
}) {
  const queryClient = useQueryClient();
  const [quantidades, setQuantidades] = useState<Record<string, string>>({});
  const materiais = useQuery({
    queryKey: ['materiais', pacienteId, 'plantao', plantaoId],
    queryFn: () => listarMateriais(pacienteId),
  });
  const consumir = useMutation({
    mutationFn: ({ materialId, quantidade }: { materialId: string; quantidade: number }) =>
      consumirMaterial(materialId, { plantaoId, quantidade }),
    onSuccess: async (_data, variables) => {
      setQuantidades((current) => ({ ...current, [variables.materialId]: '' }));
      await queryClient.invalidateQueries({ queryKey: ['materiais', pacienteId] });
    },
  });

  return (
    <section className="grid gap-4 rounded-lg border border-border p-4">
      <div>
        <h3 className="flex items-center gap-2 font-semibold">
          <PackageMinus className="size-5 text-primary" /> Materiais utilizados
        </h3>
        <p className="mt-1 text-sm text-text-muted">
          Registre o consumo durante este plantao. O historico nao pode ser alterado.
        </p>
      </div>
      {materiais.isLoading && <p className="text-sm text-text-muted">Carregando estoque...</p>}
      {materiais.data?.length === 0 && (
        <p className="text-sm text-text-muted">A familia ainda nao cadastrou materiais.</p>
      )}
      <div className="grid gap-3">
        {materiais.data?.map((material) => (
          <div
            className="grid gap-2 rounded-md bg-surface p-3 sm:grid-cols-[1fr_8rem_auto] sm:items-end"
            key={material.id}
          >
            <div>
              <p className="font-medium">{material.nome}</p>
              <p className="text-xs text-text-muted">
                Disponivel: {material.quantidadeRestante} {material.unidade}
              </p>
            </div>
            <label className="grid gap-1 text-xs font-medium">
              Quantidade
              <input
                className="min-h-11 rounded-md border border-border bg-bg px-3 text-sm"
                max={material.quantidadeRestante}
                min="0.01"
                step="0.01"
                type="number"
                value={quantidades[material.id] ?? ''}
                onChange={(event) =>
                  setQuantidades((current) => ({ ...current, [material.id]: event.target.value }))
                }
              />
            </label>
            <Button
              disabled={consumir.isPending || !Number(quantidades[material.id])}
              type="button"
              onClick={() =>
                consumir.mutate({
                  materialId: material.id,
                  quantidade: Number(quantidades[material.id]),
                })
              }
            >
              Registrar
            </Button>
          </div>
        ))}
      </div>
      {(materiais.error || consumir.error) && (
        <p className="text-sm text-danger" role="alert">
          {getApiErrorMessage(
            materiais.error || consumir.error,
            'Nao foi possivel registrar o consumo.',
          )}
        </p>
      )}
    </section>
  );
}
