import type { Plantao, SolicitarRecorrenciaPlantaoBody, Usuario } from '@quero-cuidar/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { getApiErrorMessage } from '@/lib/auth-api';

import {
  aceitarRecorrenciaPlantao,
  buscarRecorrenciaPlantao,
  recusarRecorrenciaPlantao,
  solicitarRecorrenciaPlantao,
} from './plantao-api';
import { PlantaoRecurrence } from './PlantaoRecurrence';

interface Props {
  plantao: Plantao;
  usuario: Usuario;
}

export function PlantaoRecurrenceSection({ plantao, usuario }: Props) {
  const queryClient = useQueryClient();
  const serieQuery = useQuery({
    queryKey: ['plantoes', plantao.id, 'recorrencia'],
    queryFn: () => buscarRecorrenciaPlantao(plantao.id),
  });
  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: ['plantoes'] });
  };
  const solicitarMutation = useMutation({
    mutationFn: (input: SolicitarRecorrenciaPlantaoBody) =>
      solicitarRecorrenciaPlantao(plantao.id, input),
    onSuccess: invalidate,
  });
  const aceitarMutation = useMutation({
    mutationFn: (serieId: string) => aceitarRecorrenciaPlantao(plantao.id, serieId),
    onSuccess: invalidate,
  });
  const recusarMutation = useMutation({
    mutationFn: (serieId: string) => recusarRecorrenciaPlantao(plantao.id, serieId),
    onSuccess: invalidate,
  });
  const mutationError = solicitarMutation.error || aceitarMutation.error || recusarMutation.error;

  return (
    <>
      <PlantaoRecurrence
        isPending={
          solicitarMutation.isPending || aceitarMutation.isPending || recusarMutation.isPending
        }
        plantao={plantao}
        serie={serieQuery.data ?? null}
        usuario={usuario}
        onAceitar={(serieId) => aceitarMutation.mutate(serieId)}
        onPropor={(input) => solicitarMutation.mutate(input)}
        onRecusar={(serieId) => recusarMutation.mutate(serieId)}
      />
      {mutationError && (
        <p
          className="rounded-md border border-danger/30 bg-danger/10 p-3 text-sm text-danger"
          role="alert"
        >
          {getApiErrorMessage(mutationError, 'Nao foi possivel configurar a serie.')}
        </p>
      )}
    </>
  );
}
