export function dataParam(date: Date) {
  const ano = date.getFullYear();
  const mes = String(date.getMonth() + 1).padStart(2, '0');
  const dia = String(date.getDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
}

export function segundaDaSemana(date = new Date()) {
  const result = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12);
  const day = result.getDay();
  result.setDate(result.getDate() - (day === 0 ? 6 : day - 1));
  return result;
}

export function moverSemana(date: Date, direction: -1 | 1) {
  const result = new Date(date);
  result.setDate(result.getDate() + direction * 7);
  return result;
}

export function diasDaSemana(inicio: string) {
  const base = new Date(`${inicio}T12:00:00`);
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(base);
    date.setDate(base.getDate() + index);
    return date;
  });
}
