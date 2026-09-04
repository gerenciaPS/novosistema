function validDate(year: number, month: number, day: number) {
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    return null;
  }
  return date.toISOString().slice(0, 10);
}

export function detectarDatasDisponibilidade(text: string, monthStart: string) {
  const [yearText, monthText] = monthStart.split('-');
  const year = Number(yearText);
  const month = Number(monthText);
  const dates = new Set<string>();
  for (const match of text.matchAll(/\b(\d{1,2})\/(\d{1,2})(?:\/\d{2,4})?\b/g)) {
    if (Number(match[2]) !== month) continue;
    const date = validDate(year, month, Number(match[1]));
    if (date) dates.add(date);
  }
  for (const match of text.matchAll(/\bdias?\s+(\d{1,2})\b/gi)) {
    const date = validDate(year, month, Number(match[1]));
    if (date) dates.add(date);
  }
  return [...dates].sort();
}
