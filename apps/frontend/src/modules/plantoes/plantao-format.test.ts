import { describe, expect, it } from 'vitest';

import { plantaoDisplayName } from './plantao-format';

describe('formatacao do plantao', () => {
  it('prioriza o nome da pessoa assistida', () => {
    expect(plantaoDisplayName('Maria da Silva', '2030-06-03T10:00:00-03:00')).toBe(
      'Maria da Silva',
    );
  });

  it('mantem uma identificacao util quando o nome nao estiver disponivel', () => {
    expect(plantaoDisplayName(null, '2030-06-03T10:00:00-03:00')).toMatch(
      /^Plantao em 03\/06\/2030$/,
    );
  });
});
