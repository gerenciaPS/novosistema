import { ERROR_CODES } from '@quero-cuidar/shared';
import { describe, expect, it } from 'vitest';

import { AuthAttemptStore } from '../auth-attempt-store';

describe('AuthAttemptStore', () => {
  it('bloqueia a conta por cinco minutos apos a terceira falha', async () => {
    const store = new AuthAttemptStore();
    const now = new Date('2026-07-13T12:00:00Z').getTime();

    await store.registerFailure('pessoa@example.com', now);
    await store.registerFailure('pessoa@example.com', now);
    await store.registerFailure('pessoa@example.com', now);

    await expect(store.assertAllowed('pessoa@example.com', now)).rejects.toEqual(
      expect.objectContaining({
        code: ERROR_CODES.CONTA_BLOQUEADA,
        statusCode: 429,
      }),
    );
    await expect(
      store.assertAllowed('pessoa@example.com', now + 5 * 60_000),
    ).resolves.toBeUndefined();
  });

  it('limpa o historico depois de um login bem-sucedido', async () => {
    const store = new AuthAttemptStore();
    await store.registerFailure('pessoa@example.com');
    await store.registerFailure('pessoa@example.com');
    await store.registerSuccess('pessoa@example.com');

    await store.registerFailure('pessoa@example.com');
    await expect(store.assertAllowed('pessoa@example.com')).resolves.toBeUndefined();
  });
});
