import { ERROR_CODES } from '@quero-cuidar/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { RedisAuthAttemptStore, type RedisAttemptClient } from '../auth-attempt-store';

const now = new Date('2026-07-27T18:00:00Z').getTime();
const pepper = 'teste-auth-attempt-pepper-com-32-caracteres';

describe('RedisAuthAttemptStore', () => {
  const client = {
    del: vi.fn(),
    eval: vi.fn(),
    get: vi.fn(),
  };
  const clientProvider = async () => client as unknown as RedisAttemptClient;

  beforeEach(() => {
    vi.clearAllMocks();
    client.del.mockResolvedValue(1);
    client.eval.mockResolvedValue('{}');
    client.get.mockResolvedValue(null);
  });

  it('atualiza a falha atomicamente sem expor o email na chave', async () => {
    const store = new RedisAuthAttemptStore(clientProvider, pepper);

    await store.registerFailure(' Pessoa@Example.com ', now);
    await store.registerFailure('pessoa@example.com', now);

    const firstOptions = client.eval.mock.calls[0]?.[1] as {
      keys: string[];
      arguments: string[];
    };
    const secondOptions = client.eval.mock.calls[1]?.[1] as typeof firstOptions;
    expect(firstOptions.keys[0]).toMatch(/^qc:auth:attempts:v1:[a-f0-9]{64}$/);
    expect(firstOptions.keys[0]).not.toContain('pessoa');
    expect(secondOptions.keys[0]).toBe(firstOptions.keys[0]);
    expect(firstOptions.arguments).toEqual([
      String(now),
      '300000',
      '600000',
      '1800000',
      '3600000',
      '604800000',
    ]);
  });

  it('propaga o bloqueio compartilhado com o tempo restante', async () => {
    client.get.mockResolvedValue(
      JSON.stringify({ failures: 0, blockLevel: 1, blockedUntil: now + 5 * 60_000 }),
    );
    const store = new RedisAuthAttemptStore(clientProvider, pepper);

    await expect(store.assertAllowed('pessoa@example.com', now)).rejects.toEqual(
      expect.objectContaining({
        code: ERROR_CODES.CONTA_BLOQUEADA,
        statusCode: 429,
        details: { retryAfterSeconds: 300 },
      }),
    );
  });

  it('falha de modo fechado quando o Redis fica indisponivel', async () => {
    client.get.mockRejectedValue(new Error('redis indisponivel'));
    const store = new RedisAuthAttemptStore(clientProvider, pepper);

    await expect(store.assertAllowed('pessoa@example.com', now)).rejects.toEqual(
      expect.objectContaining({
        code: ERROR_CODES.SERVICO_DADOS_INDISPONIVEL,
        statusCode: 503,
      }),
    );
  });
});
