import type { Plantao } from '@quero-cuidar/shared';

export const statusPlantaoLabel: Record<Plantao['status'], string> = {
  vago: 'Vago',
  convite_enviado: 'Convite enviado',
  interesse_manifestado: 'Interesse manifestado',
  em_negociacao: 'Em negociacao',
  agendado: 'Agendado',
  em_andamento: 'Em andamento',
  finalizado: 'Finalizado',
  cancelado: 'Cancelado',
  recusado: 'Recusado',
  expirado: 'Expirado',
  sem_acordo: 'Sem acordo',
};

export const modoEscalaLabel: Record<Plantao['modoEscala'], string> = {
  inteligente: 'Inteligente',
  livre: 'Livre',
  rapida: 'Rapida',
  customizada: 'Customizada',
};

export const tipoSolicitacaoLabel: Record<Plantao['tipoSolicitacao'], string> = {
  convite_direto: 'Convite direto',
  demanda_aberta: 'Demanda aberta',
};

export function formatDateTime(value: string) {
  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date(value));
}

export function formatMoney(value: number) {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value);
}

export function plantaoDisplayName(pacienteNome: string | null | undefined, inicio: string) {
  if (pacienteNome?.trim()) return pacienteNome;
  const data = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short' }).format(new Date(inicio));
  return `Plantao em ${data}`;
}
