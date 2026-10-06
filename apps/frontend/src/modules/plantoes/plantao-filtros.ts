import type { Plantao } from '@quero-cuidar/shared';

export function filtrarPlantoes(plantoes: Plantao[], filtro: string, usuarioId: string) {
  if (filtro === 'oportunidades') return plantoes.filter(ehOportunidade);
  const estados: Record<string, Plantao['status'][]> = {
    convites: ['convite_enviado'],
    confirmados: ['agendado'],
    em_andamento: ['em_andamento'],
    historico: ['finalizado', 'cancelado', 'recusado', 'expirado', 'sem_acordo'],
  };
  const permitidos = estados[filtro];
  if (!permitidos) return plantoes;
  return plantoes.filter(
    (plantao) => plantao.profissionalId === usuarioId && permitidos.includes(plantao.status),
  );
}

export function ehOportunidade(plantao: Plantao) {
  return (
    plantao.tipoSolicitacao === 'demanda_aberta' &&
    ['vago', 'interesse_manifestado'].includes(plantao.status) &&
    !plantao.profissionalId
  );
}
