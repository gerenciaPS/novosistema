import type {
  CategoriaProfissionalCalendarioSchema,
  StatusEspacoEscala,
  StatusFinanceiroCalendario,
  StatusVisualCalendario,
  TipoTurnoEscala,
} from '@quero-cuidar/shared';
import type { z } from 'zod';

export const statusVisualLabel: Record<StatusVisualCalendario, string> = {
  vago: 'Vago',
  convite_enviado: 'Convite enviado',
  aguardando_resposta: 'Aguardando resposta',
  profissional_selecionado: 'Profissional selecionado',
  confirmado: 'Confirmado',
  em_andamento: 'Em andamento',
  finalizado: 'Finalizado',
  cancelado: 'Cancelado',
  expirado: 'Expirado',
  sem_acordo: 'Sem acordo',
};

export const statusVisualClass: Record<StatusVisualCalendario, string> = {
  vago: 'border-status-vago bg-surface',
  convite_enviado: 'border-status-convite-enviado bg-warning/10',
  aguardando_resposta: 'border-status-interesse-manifestado bg-info/10',
  profissional_selecionado: 'border-primary bg-primary/10',
  confirmado: 'border-status-agendado bg-primary/10',
  em_andamento: 'border-status-em-andamento bg-info/10',
  finalizado: 'border-status-finalizado bg-surface',
  cancelado: 'border-status-cancelado bg-danger/10',
  expirado: 'border-status-expirado bg-surface',
  sem_acordo: 'border-status-expirado bg-surface',
};

export const statusFinanceiroLabel: Record<StatusFinanceiroCalendario, string> = {
  nao_gerado: 'Pagamento não gerado',
  pendente: 'Pagamento pendente',
  pago: 'Pago',
  estornado: 'Estornado',
  cancelado: 'Pagamento cancelado',
};

export const statusEspacoLabel: Record<StatusEspacoEscala, string> = {
  vago: 'Plantão vago',
  aguardando_confirmacao: 'Aguardando confirmação',
  confirmado: 'Confirmado',
  em_andamento: 'Em andamento',
  familiar: 'Familiar',
  desativado: 'Desativado',
  folga_escala: 'Folga da escala 12x36',
  finalizado: 'Finalizado',
};

export const tipoTurnoClass: Record<TipoTurnoEscala, string> = {
  diurno_12h: 'border-amber-500 bg-amber-500/20 text-text',
  noturno_12h: 'border-blue-500 bg-blue-500/20 text-text',
  oito_horas: 'border-emerald-500 bg-emerald-500/20 text-text',
  customizado: 'border-pink-500 bg-pink-500/20 text-text',
  avulso: 'border-slate-500 bg-slate-500/20 text-text',
};

type CategoriaProfissional = z.infer<typeof CategoriaProfissionalCalendarioSchema>;
export const categoriaLabel: Record<CategoriaProfissional, string> = {
  cuidador: 'Cuidador(a)',
  tecnico: 'Técnico(a) de enfermagem',
  enfermeiro: 'Enfermeiro(a)',
  assistente: 'Profissional assistente',
};

export function formatarHora(value: string) {
  return new Intl.DateTimeFormat('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'America/Sao_Paulo',
  }).format(new Date(value));
}

export function formatarMoeda(value: number) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
}
