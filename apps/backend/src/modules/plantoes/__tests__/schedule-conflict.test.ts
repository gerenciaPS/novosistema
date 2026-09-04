import { describe, expect, it } from 'vitest';

import { intervalosConflitam } from '../schedule-conflict';

const agenda = {
  inicio: '2026-07-27T08:00:00-03:00',
  fim: '2026-07-27T16:00:00-03:00',
};

describe('conflito de agenda profissional', () => {
  it('detecta sobreposição parcial ou total', () => {
    expect(
      intervalosConflitam(agenda, {
        inicio: '2026-07-27T12:00:00-03:00',
        fim: '2026-07-27T18:00:00-03:00',
      }),
    ).toBe(true);
    expect(
      intervalosConflitam(agenda, {
        inicio: '2026-07-27T09:00:00-03:00',
        fim: '2026-07-27T10:00:00-03:00',
      }),
    ).toBe(true);
  });

  it('permite plantoes adjacentes sem sobreposição', () => {
    expect(
      intervalosConflitam(agenda, {
        inicio: '2026-07-27T16:00:00-03:00',
        fim: '2026-07-27T20:00:00-03:00',
      }),
    ).toBe(false);
    expect(
      intervalosConflitam(agenda, {
        inicio: '2026-07-27T04:00:00-03:00',
        fim: '2026-07-27T08:00:00-03:00',
      }),
    ).toBe(false);
  });
});
