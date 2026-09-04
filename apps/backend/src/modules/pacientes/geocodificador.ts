import { ERROR_CODES } from '@quero-cuidar/shared';

import { AppError } from '../../shared/errors/app-error';

export interface EnderecoGeocodificacao {
  cep: string;
  logradouro: string;
  numero: string;
  bairro: string;
  cidade: string;
  uf: string;
}

export interface Coordenadas {
  latitude: number;
  longitude: number;
}

export interface Geocodificador {
  localizar: (endereco: EnderecoGeocodificacao) => Promise<Coordenadas>;
}

interface NominatimResult {
  lat?: string;
  lon?: string;
}

function indisponivel() {
  return new AppError(
    ERROR_CODES.SERVICO_GEOLOCALIZACAO_INDISPONIVEL,
    'Nao foi possivel localizar as coordenadas deste endereco.',
    503,
  );
}

export class NominatimGeocodificador implements Geocodificador {
  async localizar(endereco: EnderecoGeocodificacao): Promise<Coordenadas> {
    const query = [
      endereco.logradouro,
      endereco.numero,
      endereco.bairro,
      endereco.cidade,
      endereco.uf,
      endereco.cep,
      'Brasil',
    ].join(', ');
    const params = new URLSearchParams({
      q: query,
      format: 'jsonv2',
      limit: '1',
      countrycodes: 'br',
    });
    let response: Response;
    try {
      response = await fetch(`https://nominatim.openstreetmap.org/search?${params}`, {
        headers: {
          Accept: 'application/json',
          'Accept-Language': 'pt-BR',
          'User-Agent': 'QueroCuidar/0.1 (cadastro de cliente assistido)',
        },
        signal: AbortSignal.timeout(8_000),
      });
    } catch {
      throw indisponivel();
    }
    if (!response.ok) throw indisponivel();
    const [result] = (await response.json()) as NominatimResult[];
    const latitude = Number(result?.lat);
    const longitude = Number(result?.lon);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) throw indisponivel();
    return { latitude, longitude };
  }
}
