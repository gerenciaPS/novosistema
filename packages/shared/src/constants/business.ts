export const TAXA_PLATAFORMA = 0.15;
export const DURACAO_MAX_PLANTAO_HORAS = 24;
export const LIMITE_ALERTA_TRABALHISTA_HORAS = 12;
export const RAIO_CHECKIN_METROS = 100;
export const JANELA_CHECKIN_ANTES_MINUTOS = 15;
export const JANELA_CHECKIN_DEPOIS_MINUTOS = 30;
export const JANELA_CHECKOUT_ANTES_MINUTOS = 15;
export const JANELA_CHECKOUT_DEPOIS_MINUTOS = 30;
export const RODADAS_MAXIMAS_NEGOCIACAO = 3;
export const PISO_NEGOCIACAO_PERCENTUAL = 0.7;
export const PERIODO_CONTESTACAO_HORAS = 24;

export const STATUS_PLANTAO = {
  VAGO: 'vago',
  CONVITE_ENVIADO: 'convite_enviado',
  INTERESSE_MANIFESTADO: 'interesse_manifestado',
  EM_NEGOCIACAO: 'em_negociacao',
  AGENDADO: 'agendado',
  EM_ANDAMENTO: 'em_andamento',
  FINALIZADO: 'finalizado',
  CANCELADO: 'cancelado',
  RECUSADO: 'recusado',
  EXPIRADO: 'expirado',
  SEM_ACORDO: 'sem_acordo',
} as const;

export type StatusPlantao = (typeof STATUS_PLANTAO)[keyof typeof STATUS_PLANTAO];
