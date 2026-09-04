import type { Disponibilidade, ProfissionalPublico } from '@quero-cuidar/shared';

const dias: Record<string, Disponibilidade[number]['dia']> = {
  Sun: 'domingo',
  Mon: 'segunda',
  Tue: 'terca',
  Wed: 'quarta',
  Thu: 'quinta',
  Fri: 'sexta',
  Sat: 'sabado',
};

function horarioBusca(value: string) {
  const parts = new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: 'America/Sao_Paulo',
  }).formatToParts(new Date(value));
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? '';
  return {
    dia: dias[get('weekday')],
    hora: `${get('hour')}:${get('minute')}`,
    data: `${get('year')}-${get('month')}-${get('day')}`,
  };
}

export function estaDisponivel(
  profissional: ProfissionalPublico,
  disponibilidadeEm?: string,
  disponibilidadeAte?: string,
) {
  if (!profissional.participaPlantoes || profissional.disponibilidade.length === 0) return false;
  if (!disponibilidadeEm) return true;
  const inicio = horarioBusca(disponibilidadeEm);
  if (!disponibilidadeAte) {
    return profissional.disponibilidade.some(
      (periodo) =>
        periodo.dia === inicio.dia && periodo.inicio <= inicio.hora && periodo.fim >= inicio.hora,
    );
  }
  if (new Date(disponibilidadeAte) <= new Date(disponibilidadeEm)) return false;
  const fim = horarioBusca(disponibilidadeAte);
  if (inicio.data === fim.data) {
    return profissional.disponibilidade.some(
      (periodo) =>
        periodo.dia === inicio.dia && periodo.inicio <= inicio.hora && periodo.fim >= fim.hora,
    );
  }
  const cobreInicio = profissional.disponibilidade.some(
    (periodo) =>
      periodo.dia === inicio.dia && periodo.inicio <= inicio.hora && periodo.fim === '23:59',
  );
  const cobreFim = profissional.disponibilidade.some(
    (periodo) => periodo.dia === fim.dia && periodo.inicio === '00:00' && periodo.fim >= fim.hora,
  );
  return cobreInicio && cobreFim;
}
