import { describe, expect, it } from 'vitest';

import { checkReadiness } from '../health.service';

describe('prontidao do backend', () => {
  it('fica pronto quando o banco responde', async () => {
    await expect(checkReadiness({ database: async () => undefined })).resolves.toEqual({
      status: 'ready',
      dependencies: { database: 'ok', redis: 'disabled' },
    });
  });

  it('fica degradado quando o banco falha', async () => {
    await expect(
      checkReadiness({
        database: async () => {
          throw new Error('indisponivel');
        },
      }),
    ).resolves.toEqual({
      status: 'degraded',
      dependencies: { database: 'error', redis: 'disabled' },
    });
  });
});
