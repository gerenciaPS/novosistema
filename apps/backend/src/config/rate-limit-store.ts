import { createHmac } from 'node:crypto';
import { RedisStore, type RedisReply } from 'rate-limit-redis';

import { env } from './env';
import { getRedisClient } from './redis';

export function rateLimitKey(...parts: string[]) {
  return createHmac('sha256', env.AUTH_ATTEMPT_KEY_PEPPER)
    .update(parts.map((part) => part.trim().toLowerCase()).join('\u0000'))
    .digest('hex');
}

export function createRateLimitStore(scope: string) {
  if (!env.REDIS_URL) return undefined;
  return new RedisStore({
    prefix: `qc:rate-limit:${scope}:`,
    sendCommand: async (...args: string[]) =>
      (await (await getRedisClient()).sendCommand(args)) as RedisReply,
  });
}
