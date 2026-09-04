import type { VisaoCalendario } from '@quero-cuidar/shared';

export const DIAS_SEMANA = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sab', 'Dom'];

export function dataLocal(value?: string | null) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return new Date();
  const [ano, mes, dia] = value.split('-').map(Number) as [number, number, number];
  const date = new Date(ano, mes - 1, dia, 12);
  return Number.isNaN(date.getTime()) ? new Date() : date;
}

export function dataParam(date: Date) {
  const ano = date.getFullYear();
  const mes = String(date.getMonth() + 1).padStart(2, '0');
  const dia = String(date.getDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
}

export function somarDias(date: Date, quantidade: number) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + quantidade);
}

export function somarMeses(date: Date, quantidade: number) {
  return new Date(date.getFullYear(), date.getMonth() + quantidade, 1);
}

export function inicioSemana(date: Date) {
  const dia = date.getDay();
  return somarDias(date, -(dia === 0 ? 6 : dia - 1));
}

export function intervaloCalendario(date: Date, visao: VisaoCalendario) {
  if (visao === 'dia') {
    const inicio = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    return { inicio, fim: somarDias(inicio, 1) };
  }
  if (visao === 'semana') {
    const inicio = inicioSemana(date);
    return { inicio, fim: somarDias(inicio, 7) };
  }
  const primeiro = new Date(date.getFullYear(), date.getMonth(), 1);
  if (visao === 'agenda') {
    return { inicio: primeiro, fim: new Date(date.getFullYear(), date.getMonth() + 1, 1) };
  }
  return { inicio: primeiro, fim: new Date(date.getFullYear(), date.getMonth() + 1, 1) };
}

export function diasDoIntervalo(inicio: Date, total: number) {
  return Array.from({ length: total }, (_, index) => somarDias(inicio, index));
}

export function periodoLabel(date: Date, visao: VisaoCalendario) {
  if (visao === 'dia') {
    return new Intl.DateTimeFormat('pt-BR', {
      weekday: 'long',
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    }).format(date);
  }
  if (visao === 'semana') {
    const inicio = inicioSemana(date);
    const fim = somarDias(inicio, 6);
    return `${inicio.toLocaleDateString('pt-BR')} a ${fim.toLocaleDateString('pt-BR')}`;
  }
  return new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' }).format(date);
}

function dataNoFusoHorario(value: string, fusoHorario: string) {
  const partes = new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: fusoHorario,
  }).formatToParts(new Date(value));
  const parte = (tipo: Intl.DateTimeFormatPartTypes) =>
    partes.find((item) => item.type === tipo)?.value ?? '';
  return `${parte('year')}-${parte('month')}-${parte('day')}`;
}

export function plantaoNoDia(
  plantao: { inicio: string; fim: string },
  dia: Date,
  fusoHorario = 'America/Sao_Paulo',
) {
  return dataNoFusoHorario(plantao.inicio, fusoHorario) === dataParam(dia);
}

export function plantoesDoDia<T extends { inicio: string; fim: string }>(
  plantoes: T[],
  dia: Date,
  fusoHorario = 'America/Sao_Paulo',
) {
  return plantoes.filter((plantao) => plantaoNoDia(plantao, dia, fusoHorario));
}

export function moverPeriodo(date: Date, visao: VisaoCalendario, direcao: -1 | 1) {
  if (visao === 'dia') return somarDias(date, direcao);
  if (visao === 'semana') return somarDias(date, 7 * direcao);
  return somarMeses(date, direcao);
}
