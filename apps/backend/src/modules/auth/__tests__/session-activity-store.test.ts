import { ERROR_CODES } from '@quero-cuidar/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { RedisSessionActivityStore, type RedisSessionClient } from '../session-activity-store';

const pepper = 'teste-session-activity-pepper-com-32-caracteres';

function token(sessionId: string) {
  const payload = Buffer.from(JSON.stringify({ session_id: sessionId })).toString('base64url');
  return `header.${payload}.signature`;
}

describe('RedisSessionActivityStore', () => {
  const client = {
    del: vi.fn(),
    eval: vi.fn(),
    set: vi.fn(),
  };
  const provider = async () => client as unknown as RedisSessionClient;
  const accessToken = token('11111111-1111-4111-8111-111111111111');

  beforeEach(() => {
    vi.clearAllMocks();
    client.del.mockResolvedValue(1);
    client.eval.mockResolvedValue(1);
    client.set.mockResolvedValue('OK');
  });

  it('cria uma chave pseudonimizada com validade de sessenta minutos', async () => {
    await new RedisSessionActivityStore(provider, pepper).establish(accessToken);

    const key = client.set.mock.calls[0]?.[0] as string;
    expect(key).toMatch(/^qc:auth:sessions:v1:[a-f0-9]{64}$/);
    expect(key).not.toContain('11111111');
    expect(client.set).toHaveBeenCalledWith(key, 'active', { PX: 3_600_000 });
  });

  it('renova a validade em cada requisicao autenticada', async () => {
    await new RedisSessionActivityStore(provider, pepper).assertAndTouch(accessToken);

    expect(client.eval.mock.calls[0]?.[1]).toEqual(
      expect.objectContaining({ arguments: ['3600000'] }),
    );
  });

  it('rejeita sessao ausente ou expirada', async () => {
    client.eval.mockResolvedValue(0);

    await expect(
      new RedisSessionActivityStore(provider, pepper).assertAndTouch(accessToken),
    ).rejects.toEqual(
      expect.objectContaining({ code: ERROR_CODES.SESSAO_EXPIRADA, statusCode: 401 }),
    );
  });

  it('substitui atomicamente a identidade da sessao apos MFA', async () => {
    const nextToken = token('22222222-2222-4222-8222-222222222222');

    await new RedisSessionActivityStore(provider, pepper).replace(accessToken, nextToken);

    const options = client.eval.mock.calls[0]?.[1] as { keys: string[]; arguments: string[] };
    expect(options.keys).toHaveLength(2);
    expect(options.keys[0]).not.toBe(options.keys[1]);
    expect(options.arguments).toEqual(['3600000']);
  });

  it('falha de modo fechado se o Redis configurado ficar indisponivel', async () => {
    client.eval.mockRejectedValue(new Error('redis indisponivel'));

    await expect(
      new RedisSessionActivityStore(provider, pepper).assertAndTouch(accessToken),
    ).rejects.toEqual(
      expect.objectContaining({
        code: ERROR_CODES.SERVICO_AUTENTICACAO_INDISPONIVEL,
        statusCode: 503,
      }),
    );
  });
});
