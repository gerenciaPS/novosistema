import type { Plantao, ReagendarPlantaoBody, Usuario } from '@quero-cuidar/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { getApiErrorMessage } from '@/lib/auth-api';

import {
  aceitarReagendamentoPlantao,
  listarReagendamentosPlantao,
  recusarReagendamentoPlantao,
  solicitarReagendamentoPlantao,
} from './plantao-api';
import { PlantaoRescheduling } from './PlantaoRescheduling';

interface Props {
  plantao: Plantao;
  usuario: Usuario;
}

export function PlantaoReschedulingSection({ plantao, usuario }: Props) {
  const queryClient = useQueryClient();
  const reagendamentosQuery = useQuery({
    queryKey: ['plantoes', plantao.id, 'reagendamentos'],
    queryFn: () => listarReagendamentosPlantao(plantao.id),
  });
  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: ['plantoes'] });
  };
  const solicitarMutation = useMutation({
    mutationFn: (input: ReagendarPlantaoBody) => solicitarReagendamentoPlantao(plantao.id, input),
    onSuccess: invalidate,
  });
  const aceitarMutation = useMutation({
    mutationFn: (solicitacaoId: string) => aceitarReagendamentoPlantao(plantao.id, solicitacaoId),
    onSuccess: invalidate,
  });
  const recusarMutation = useMutation({
    mutationFn: (solicitacaoId: string) => recusarReagendamentoPlantao(plantao.id, solicitacaoId),
    onSuccess: invalidate,
  });
  const mutationError = solicitarMutation.error || aceitarMutation.error || recusarMutation.error;

  return (
    <>
      <PlantaoRescheduling
        isPending={
          solicitarMutation.isPending || aceitarMutation.isPending || recusarMutation.isPending
        }
        plantao={plantao}
        reagendamentos={reagendamentosQuery.data ?? []}
        usuario={usuario}
        onAceitar={(solicitacaoId) => aceitarMutation.mutate(solicitacaoId)}
        onPropor={(input) => solicitarMutation.mutate(input)}
        onRecusar={(solicitacaoId) => recusarMutation.mutate(solicitacaoId)}
      />
      {mutationError && (
        <p
          className="rounded-md border border-danger/30 bg-danger/10 p-3 text-sm text-danger"
          role="alert"
        >
          {getApiErrorMessage(mutationError, 'Nao foi possivel reagendar o plantao.')}
        </p>
      )}
    </>
  );
}
