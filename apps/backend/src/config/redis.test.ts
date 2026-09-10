import { beforeEach, describe, expect, it, vi } from 'vitest';

const { client, createClient } = vi.hoisted(() => ({
  client: {
    isOpen: false,
    isReady: false,
    connect: vi.fn(),
    close: vi.fn(),
    on: vi.fn(),
  },
  createClient: vi.fn(),
}));

vi.mock('redis', () => ({ createClient }));
vi.mock('./env', () => ({ env: { REDIS_URL: 'redis://127.0.0.1:6380' } }));
vi.mock('./logger', () => ({ logger: { error: vi.fn() } }));

describe('cliente Redis compartilhado', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    client.isOpen = false;
    client.isReady = false;
    client.close.mockResolvedValue(undefined);
    createClient.mockReturnValue(client);
    const { closeRedisClient } = await import('./redis');
    await closeRedisClient();
  });

  it('devolve sempre a referencia capturada durante a conexao', async () => {
    let finishConnection: (() => void) | undefined;
    client.connect.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          finishConnection = resolve;
        }),
    );
    const { getRedisClient } = await import('./redis');

    const pending = getRedisClient();
    finishConnection?.();

    await expect(pending).resolves.toBe(client);
  });

  it('nao chama connect novamente enquanto o cliente esta reconectando', async () => {
    client.isOpen = true;
    const { getRedisClient } = await import('./redis');

    await expect(getRedisClient()).resolves.toBe(client);
    expect(client.connect).not.toHaveBeenCalled();
  });

  it('nao resolve como null quando o encerramento concorre com a conexao', async () => {
    let finishConnection: (() => void) | undefined;
    client.connect.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          finishConnection = resolve;
        }),
    );
    const { closeRedisClient, getRedisClient } = await import('./redis');

    const pending = getRedisClient();
    await closeRedisClient();
    finishConnection?.();

    await expect(pending).resolves.toBe(client);
  });
});
