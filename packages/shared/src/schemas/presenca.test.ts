import { describe, expect, it } from 'vitest';

import {
  RegistrarCheckoutBodySchema,
  SolicitacaoPresencaExcepcionalSchema,
  SolicitarPresencaExcepcionalBodySchema,
} from './presenca';

const presencaValida = {
  fotoPath: 'usuario/plantao/checkin/foto.jpg',
  latitude: -23.55052,
  longitude: -46.633308,
  precisaoMetros: 12,
  dispositivoInfo: { plataforma: 'web' },
};

describe('schemas de presenca', () => {
  it('aceita checkout com PIN numerico de 4 a 8 digitos', () => {
    expect(RegistrarCheckoutBodySchema.parse({ ...presencaValida, assinaturaPin: '4821' })).toEqual(
      expect.objectContaining({ assinaturaPin: '4821' }),
    );
  });

  it('rejeita PIN curto e coordenadas fora dos limites', () => {
    expect(
      RegistrarCheckoutBodySchema.safeParse({
        ...presencaValida,
        latitude: 91,
        assinaturaPin: '12',
      }).success,
    ).toBe(false);
  });

  it('exige justificativa relevante para uma excecao', () => {
    expect(
      SolicitarPresencaExcepcionalBodySchema.safeParse({
        ...presencaValida,
        motivo: 'atraso',
      }).success,
    ).toBe(false);
  });

  it('exibe os prazos operacionais da solicitacao excepcional', () => {
    expect(
      SolicitacaoPresencaExcepcionalSchema.parse({
        id: '087d7011-495a-4b2f-bde0-996a2c29a49a',
        plantaoId: 'd4858cf2-9620-43dd-b7d8-e5b572d353f0',
        profissionalId: '5d6751cb-0c2f-4de4-a08d-8329d4743813',
        tipo: 'checkin',
        motivo: 'Atraso causado por bloqueio inesperado na via principal.',
        fotoPath: 'usuario/plantao/checkin/foto.jpg',
        latitude: -23.55052,
        longitude: -46.633308,
        distanciaMetros: 18,
        precisaoMetros: 12,
        status: 'pendente',
        solicitadoEm: '2026-07-27T18:00:00.000Z',
        lembreteEm: '2026-07-27T18:15:00.000Z',
        expiraEm: '2026-07-27T18:30:00.000Z',
        lembreteEnviadoEm: null,
        respondidoEm: null,
        respondidoPor: null,
      }).expiraEm,
    ).toBe('2026-07-27T18:30:00.000Z');
  });
});
