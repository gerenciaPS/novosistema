import { describe, expect, it } from 'vitest';

import { ApiUrlSchema } from './env';

describe('configuracao da URL da API', () => {
  it('aceita URL absoluta para desenvolvimento local', () => {
    expect(ApiUrlSchema.parse('http://localhost:3000/api/v1')).toBe('http://localhost:3000/api/v1');
  });

  it('aceita caminho relativo para manter a API no mesmo dominio', () => {
    expect(ApiUrlSchema.parse('/api/v1')).toBe('/api/v1');
  });

  it('recusa URL relativa a outro dominio', () => {
    expect(() => ApiUrlSchema.parse('//dominio-nao-autorizado.example/api')).toThrow();
  });
});
