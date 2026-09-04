import { describe, expect, it } from 'vitest';

import { apiRateLimitKey } from './rate-limit';

describe('rate limit global da API', () => {
  it('isola credenciais autenticadas que compartilham o mesmo IP', () => {
    const first = apiRateLimitKey('Bearer token-primeiro', '127.0.0.1');
    const second = apiRateLimitKey('Bearer token-segundo', '127.0.0.1');

    expect(first).not.toBe(second);
    expect(first).toMatch(/^[a-f0-9]{64}$/);
    expect(first).not.toContain('token-primeiro');
  });

  it('mantem a mesma cota quando a credencial aparece com caixa diferente no esquema', () => {
    expect(apiRateLimitKey('bearer token-estavel', '127.0.0.1')).toBe(
      apiRateLimitKey('Bearer token-estavel', '10.0.0.1'),
    );
  });

  it('usa o IP pseudonimizado quando a requisicao e anonima', () => {
    const first = apiRateLimitKey(undefined, '127.0.0.1');
    const second = apiRateLimitKey(undefined, '10.0.0.1');

    expect(first).not.toBe(second);
    expect(first).not.toContain('127.0.0.1');
  });
});
