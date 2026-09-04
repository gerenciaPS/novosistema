import type { AuthError } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';

import { mapAuthError } from '../auth-error';

describe('mapAuthError', () => {
  it('explica uma indisponibilidade temporaria de rede', () => {
    const error = Object.assign(new Error('fetch failed'), {
      name: 'AuthRetryableFetchError',
      status: 0,
    }) as AuthError;

    const mapped = mapAuthError(error);

    expect(mapped.statusCode).toBe(503);
    expect(mapped.message).toContain('temporariamente indisponivel');
  });
});
