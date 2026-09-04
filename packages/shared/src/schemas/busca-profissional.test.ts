import { describe, expect, it } from 'vitest';

import { BuscaProfissionaisQuerySchema } from './busca-profissional';

describe('filtros de busca profissional', () => {
  it('normaliza query strings e aplica os valores padrao', () => {
    const result = BuscaProfissionaisQuerySchema.parse({
      pacienteId: 'd4858cf2-9620-43dd-b7d8-e5b572d353f0',
      termo: '  Marina  ',
      apenasDisponiveis: 'true',
      apenasPlantoes: 'true',
      distanciaMaxKm: '25',
      experiencia: '  Alzheimer  ',
    });

    expect(result).toMatchObject({
      distanciaMaxKm: 25,
      apenasDisponiveis: true,
      apenasFavoritos: false,
      apenasPlantoes: true,
      termo: 'Marina',
      experiencia: 'Alzheimer',
      ordenarPor: 'score',
      pagina: 1,
      tamanhoPagina: 12,
    });
  });

  it('limita o termo de experiencia clinica', () => {
    const result = BuscaProfissionaisQuerySchema.safeParse({
      pacienteId: 'd4858cf2-9620-43dd-b7d8-e5b572d353f0',
      experiencia: 'a'.repeat(101),
    });

    expect(result.success).toBe(false);
  });

  it('recusa intervalo de valor invertido', () => {
    const result = BuscaProfissionaisQuerySchema.safeParse({
      pacienteId: 'd4858cf2-9620-43dd-b7d8-e5b572d353f0',
      valorMin: '100',
      valorMax: '50',
    });

    expect(result.success).toBe(false);
  });

  it('recusa intervalo de disponibilidade invertido', () => {
    const result = BuscaProfissionaisQuerySchema.safeParse({
      pacienteId: 'd4858cf2-9620-43dd-b7d8-e5b572d353f0',
      disponibilidadeEm: '2026-07-27T16:00:00-03:00',
      disponibilidadeAte: '2026-07-27T08:00:00-03:00',
    });

    expect(result.success).toBe(false);
  });
});
