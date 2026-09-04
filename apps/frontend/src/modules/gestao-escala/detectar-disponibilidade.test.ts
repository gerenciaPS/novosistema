import { describe, expect, it } from 'vitest';

import { detectarDatasDisponibilidade } from './detectar-disponibilidade';

describe('detectar datas na resposta de disponibilidade', () => {
  it('reconhece dd/mm e expressao dia, eliminando repeticoes', () => {
    expect(
      detectarDatasDisponibilidade('Posso 05/08, dia 7 e também dia 05.', '2026-08-01'),
    ).toEqual(['2026-08-05', '2026-08-07']);
  });

  it('ignora data de outro mes e dia inexistente', () => {
    expect(detectarDatasDisponibilidade('Tenho 31/08 e 02/09; dia 32 não.', '2026-08-01'))
      .toEqual(['2026-08-31']);
  });
});
