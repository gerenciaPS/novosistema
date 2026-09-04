import { ERROR_CODES } from '@quero-cuidar/shared';
import { createHmac } from 'node:crypto';

import { env } from '../../config/env';
import { getRedisClient, type RedisClient } from '../../config/redis';
import { AppError } from '../../shared/errors/app-error';

interface AttemptState {
  failures: number;
  blockLevel: number;
  blockedUntil?: number;
}

const BLOCK_DURATIONS_MS = [5, 10, 30, 60].map((minutes) => minutes * 60_000);
const REDIS_STATE_TTL_MS = 7 * 24 * 60 * 60_000;

export interface AuthAttemptStoreContract {
  assertAllowed: (email: string, now?: number) => Promise<void>;
  registerFailure: (email: string, now?: number) => Promise<void>;
  registerSuccess: (email: string) => Promise<void>;
}

export type RedisAttemptClient = Pick<RedisClient, 'del' | 'eval' | 'get'>;
type RedisClientProvider = () => Promise<RedisAttemptClient>;

function blockedError(blockedUntil: number, now: number) {
  return new AppError(
    ERROR_CODES.CONTA_BLOQUEADA,
    'Muitas tentativas. Aguarde antes de tentar novamente.',
    429,
    { retryAfterSeconds: Math.ceil((blockedUntil - now) / 1000) },
  );
}

function unavailableError() {
  return new AppError(
    ERROR_CODES.SERVICO_DADOS_INDISPONIVEL,
    'A protecao de acesso esta temporariamente indisponivel.',
    503,
  );
}

function parseState(value: string | null): AttemptState | null {
  if (!value) return null;
  const state = JSON.parse(value) as Partial<AttemptState>;
  if (
    !Number.isInteger(state.failures) ||
    !Number.isInteger(state.blockLevel) ||
    (state.blockedUntil !== undefined && !Number.isFinite(state.blockedUntil))
  ) {
    throw new Error('estado de tentativas invalido');
  }
  return state as AttemptState;
}

export class AuthAttemptStore implements AuthAttemptStoreContract {
  private readonly attempts = new Map<string, AttemptState>();

  async assertAllowed(email: string, now = Date.now()) {
    const state = this.attempts.get(email);
    if (!state?.blockedUntil || state.blockedUntil <= now) return;
    throw blockedError(state.blockedUntil, now);
  }

  async registerFailure(email: string, now = Date.now()) {
    const current = this.attempts.get(email) ?? { failures: 0, blockLevel: 0 };
    const failures = current.failures + 1;

    if (failures < 3) {
      this.attempts.set(email, { ...current, failures });
      return;
    }

    const durationIndex = Math.min(current.blockLevel, BLOCK_DURATIONS_MS.length - 1);
    const blockDuration = BLOCK_DURATIONS_MS[durationIndex] ?? 60 * 60_000;
    this.attempts.set(email, {
      failures: 0,
      blockLevel: current.blockLevel + 1,
      blockedUntil: now + blockDuration,
    });
  }

  async registerSuccess(email: string) {
    this.attempts.delete(email);
  }
}

const REGISTER_FAILURE_SCRIPT = `
local raw = redis.call('GET', KEYS[1])
local state = raw and cjson.decode(raw) or { failures = 0, blockLevel = 0 }
state.failures = (state.failures or 0) + 1
if state.failures >= 3 then
  local level = math.min((state.blockLevel or 0) + 1, 4)
  local durations = { tonumber(ARGV[2]), tonumber(ARGV[3]), tonumber(ARGV[4]), tonumber(ARGV[5]) }
  state.failures = 0
  state.blockLevel = level
  state.blockedUntil = tonumber(ARGV[1]) + durations[level]
end
redis.call('SET', KEYS[1], cjson.encode(state), 'PX', ARGV[6])
return cjson.encode(state)
`;

export class RedisAuthAttemptStore implements AuthAttemptStoreContract {
  constructor(
    private readonly clientProvider: RedisClientProvider = getRedisClient,
    private readonly keyPepper = env.AUTH_ATTEMPT_KEY_PEPPER,
  ) {}

  async assertAllowed(email: string, now = Date.now()) {
    try {
      const state = parseState(await (await this.clientProvider()).get(this.key(email)));
      if (state?.blockedUntil && state.blockedUntil > now) {
        throw blockedError(state.blockedUntil, now);
      }
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw unavailableError();
    }
  }

  async registerFailure(email: string, now = Date.now()) {
    try {
      await (
        await this.clientProvider()
      ).eval(REGISTER_FAILURE_SCRIPT, {
        keys: [this.key(email)],
        arguments: [String(now), ...BLOCK_DURATIONS_MS.map(String), String(REDIS_STATE_TTL_MS)],
      });
    } catch {
      throw unavailableError();
    }
  }

  async registerSuccess(email: string) {
    try {
      await (await this.clientProvider()).del(this.key(email));
    } catch {
      throw unavailableError();
    }
  }

  private key(email: string) {
    const digest = createHmac('sha256', this.keyPepper)
      .update(email.trim().toLowerCase())
      .digest('hex');
    return `qc:auth:attempts:v1:${digest}`;
  }
}

export function createAuthAttemptStore(): AuthAttemptStoreContract {
  return env.REDIS_URL ? new RedisAuthAttemptStore() : new AuthAttemptStore();
}
