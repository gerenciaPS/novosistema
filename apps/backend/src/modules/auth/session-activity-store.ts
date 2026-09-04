import { ERROR_CODES } from '@quero-cuidar/shared';
import { createHmac } from 'node:crypto';

import { env } from '../../config/env';
import { getRedisClient, type RedisClient } from '../../config/redis';
import { AppError } from '../../shared/errors/app-error';

const SESSION_IDLE_TTL_MS = 60 * 60_000;

export interface SessionActivityStoreContract {
  establish: (accessToken: string) => Promise<void>;
  assertAndTouch: (accessToken: string) => Promise<void>;
  replace: (previousAccessToken: string, nextAccessToken: string) => Promise<void>;
  clear: (accessToken: string) => Promise<void>;
}

export type RedisSessionClient = Pick<RedisClient, 'del' | 'eval' | 'set'>;
type RedisClientProvider = () => Promise<RedisSessionClient>;

function expiredError() {
  return new AppError(
    ERROR_CODES.SESSAO_EXPIRADA,
    'Sua sessao expirou por inatividade. Entre novamente.',
    401,
  );
}

function unavailableError() {
  return new AppError(
    ERROR_CODES.SERVICO_AUTENTICACAO_INDISPONIVEL,
    'Nao foi possivel validar a atividade da sessao.',
    503,
  );
}

function sessionIdFromToken(accessToken: string) {
  try {
    const payloadPart = accessToken.split('.')[1];
    if (!payloadPart) throw new Error('payload ausente');
    const payload = JSON.parse(Buffer.from(payloadPart, 'base64url').toString('utf8')) as {
      session_id?: unknown;
    };
    if (typeof payload.session_id !== 'string' || payload.session_id.length < 16) {
      throw new Error('session_id ausente');
    }
    return payload.session_id;
  } catch {
    throw expiredError();
  }
}

const TOUCH_SCRIPT = `
if redis.call('EXISTS', KEYS[1]) == 0 then return 0 end
redis.call('PEXPIRE', KEYS[1], ARGV[1])
return 1
`;

const REPLACE_SCRIPT = `
if redis.call('EXISTS', KEYS[1]) == 0 then return 0 end
redis.call('SET', KEYS[2], 'active', 'PX', ARGV[1])
if KEYS[1] ~= KEYS[2] then redis.call('DEL', KEYS[1]) end
return 1
`;

export class RedisSessionActivityStore implements SessionActivityStoreContract {
  constructor(
    private readonly clientProvider: RedisClientProvider = getRedisClient,
    private readonly keyPepper = env.AUTH_ATTEMPT_KEY_PEPPER,
  ) {}

  async establish(accessToken: string) {
    try {
      await (
        await this.clientProvider()
      ).set(this.key(accessToken), 'active', {
        PX: SESSION_IDLE_TTL_MS,
      });
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw unavailableError();
    }
  }

  async assertAndTouch(accessToken: string) {
    try {
      const result = await (
        await this.clientProvider()
      ).eval(TOUCH_SCRIPT, {
        keys: [this.key(accessToken)],
        arguments: [String(SESSION_IDLE_TTL_MS)],
      });
      if (Number(result) !== 1) throw expiredError();
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw unavailableError();
    }
  }

  async replace(previousAccessToken: string, nextAccessToken: string) {
    try {
      const result = await (
        await this.clientProvider()
      ).eval(REPLACE_SCRIPT, {
        keys: [this.key(previousAccessToken), this.key(nextAccessToken)],
        arguments: [String(SESSION_IDLE_TTL_MS)],
      });
      if (Number(result) !== 1) throw expiredError();
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw unavailableError();
    }
  }

  async clear(accessToken: string) {
    try {
      await (await this.clientProvider()).del(this.key(accessToken));
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw unavailableError();
    }
  }

  private key(accessToken: string) {
    const sessionId = sessionIdFromToken(accessToken);
    const digest = createHmac('sha256', this.keyPepper).update(sessionId).digest('hex');
    return `qc:auth:sessions:v1:${digest}`;
  }
}

export class NoopSessionActivityStore implements SessionActivityStoreContract {
  async establish() {}
  async assertAndTouch() {}
  async replace() {}
  async clear() {}
}

export function createSessionActivityStore(): SessionActivityStoreContract {
  return env.SESSION_REQUIRED ? new RedisSessionActivityStore() : new NoopSessionActivityStore();
}
