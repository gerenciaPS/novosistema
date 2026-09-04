import { afterEach, describe, expect, it, vi } from 'vitest';

import { ViaCepProvider } from '../cep-provider';

describe('ViaCepProvider', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('mapeia o retorno do ViaCEP', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json({
          logradouro: 'Praca da Se',
          bairro: 'Se',
          localidade: 'Sao Paulo',
          uf: 'SP',
        }),
      ),
    );

    await expect(new ViaCepProvider().buscar('01001000')).resolves.toEqual({
      cep: '01001000',
      logradouro: 'Praca da Se',
      bairro: 'Se',
      cidade: 'Sao Paulo',
      uf: 'SP',
    });
  });

  it('distingue CEP inexistente', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Response.json({ erro: true })),
    );

    await expect(new ViaCepProvider().buscar('00000000')).rejects.toMatchObject({
      code: 'CEP_NAO_ENCONTRADO',
      statusCode: 404,
    });
  });
});
