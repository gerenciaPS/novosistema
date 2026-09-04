import { ERROR_CODES, type EnderecoCep } from '@quero-cuidar/shared';

import { AppError } from '../../shared/errors/app-error';

interface ViaCepResponse {
  bairro?: string;
  erro?: boolean;
  localidade?: string;
  logradouro?: string;
  uf?: string;
}

export interface CepProvider {
  buscar: (cep: string) => Promise<EnderecoCep>;
}

export class ViaCepProvider implements CepProvider {
  async buscar(cep: string): Promise<EnderecoCep> {
    let response: Response;
    try {
      response = await fetch(`https://viacep.com.br/ws/${cep}/json/`, {
        signal: AbortSignal.timeout(5_000),
        headers: { Accept: 'application/json' },
      });
    } catch {
      throw new AppError(
        ERROR_CODES.SERVICO_CEP_INDISPONIVEL,
        'A consulta de CEP esta temporariamente indisponivel.',
        503,
      );
    }

    if (!response.ok) {
      throw new AppError(
        ERROR_CODES.SERVICO_CEP_INDISPONIVEL,
        'A consulta de CEP esta temporariamente indisponivel.',
        503,
      );
    }

    const data = (await response.json()) as ViaCepResponse;
    if (data.erro) {
      throw new AppError(ERROR_CODES.CEP_NAO_ENCONTRADO, 'CEP nao encontrado.', 404);
    }

    return {
      cep,
      logradouro: data.logradouro ?? '',
      bairro: data.bairro ?? '',
      cidade: data.localidade ?? '',
      uf: data.uf ?? '',
    };
  }
}
