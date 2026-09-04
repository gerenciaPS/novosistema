import { afterEach, describe, expect, it, vi } from 'vitest';

import { NominatimGeocodificador } from '../geocodificador';

const endereco = {
  cep: '01001000',
  logradouro: 'Praca da Se',
  numero: '1',
  bairro: 'Se',
  cidade: 'Sao Paulo',
  uf: 'SP',
};

describe('geocodificador Nominatim', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('converte o endereco em coordenadas', async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(JSON.stringify([{ lat: '-23.55052', lon: '-46.63331' }]), { status: 200 }),
    );
    vi.stubGlobal('fetch', fetchMock);

    await expect(new NominatimGeocodificador().localizar(endereco)).resolves.toEqual({
      latitude: -23.55052,
      longitude: -46.63331,
    });
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('nominatim.openstreetmap.org/search'),
      expect.objectContaining({ headers: expect.objectContaining({ 'Accept-Language': 'pt-BR' }) }),
    );
  });

  it('retorna erro controlado quando o endereco nao e encontrado', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify([]), { status: 200 })),
    );

    await expect(new NominatimGeocodificador().localizar(endereco)).rejects.toMatchObject({
      code: 'SERVICO_GEOLOCALIZACAO_INDISPONIVEL',
      statusCode: 503,
    });
  });
});
