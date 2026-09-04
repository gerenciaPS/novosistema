export function intervalosConflitam(
  primeiro: { inicio: string; fim: string },
  segundo: { inicio: string; fim: string },
) {
  return (
    new Date(primeiro.inicio).getTime() < new Date(segundo.fim).getTime() &&
    new Date(primeiro.fim).getTime() > new Date(segundo.inicio).getTime()
  );
}
