import { ERROR_CODES } from '@quero-cuidar/shared';
import { createHmac, randomUUID } from 'node:crypto';

import { closeRedisClient, getRedisClient } from '../src/config/redis';
import { createRateLimitStore } from '../src/config/rate-limit-store';
import { AppError } from '../src/shared/errors/app-error';
import { RedisAuthAttemptStore } from '../src/modules/auth/auth-attempt-store';
import { RedisSessionActivityStore } from '../src/modules/auth/session-activity-store';

function accessToken(sessionId: string) {
  const payload = Buffer.from(JSON.stringify({ session_id: sessionId })).toString('base64url');
  return `header.${payload}.signature`;
}

async function expectBlock(
  store: RedisAuthAttemptStore,
  email: string,
  now: number,
  expectedSeconds: number,
) {
  try {
    await store.assertAllowed(email, now);
  } catch (error) {
    if (
      error instanceof AppError &&
      error.code === ERROR_CODES.CONTA_BLOQUEADA &&
      (error.details as { retryAfterSeconds?: number })?.retryAfterSeconds === expectedSeconds
    ) {
      return;
    }
    throw error;
  }
  throw new Error('O bloqueio distribuido esperado nao foi aplicado.');
}

async function main() {
  if (!process.env.REDIS_URL) throw new Error('Defina REDIS_URL para executar esta verificacao.');
  const firstInstance = new RedisAuthAttemptStore();
  const secondInstance = new RedisAuthAttemptStore();
  const email = `redis-${randomUUID()}@example.test`;
  const firstAttemptAt = Date.now();

  try {
    await firstInstance.registerFailure(email, firstAttemptAt);
    await secondInstance.registerFailure(email, firstAttemptAt);
    await firstInstance.registerFailure(email, firstAttemptAt);
    await expectBlock(secondInstance, email, firstAttemptAt, 300);

    const secondRoundAt = firstAttemptAt + 5 * 60_000;
    await secondInstance.assertAllowed(email, secondRoundAt);
    await secondInstance.registerFailure(email, secondRoundAt);
    await firstInstance.registerFailure(email, secondRoundAt);
    await secondInstance.registerFailure(email, secondRoundAt);
    await expectBlock(firstInstance, email, secondRoundAt, 600);

    await firstInstance.registerSuccess(email);
    await secondInstance.assertAllowed(email, secondRoundAt);

    const firstRateStore = createRateLimitStore('integration');
    const secondRateStore = createRateLimitStore('integration');
    if (!firstRateStore || !secondRateStore) throw new Error('Store Redis de rate limit ausente.');
    firstRateStore.init({ windowMs: 60_000 } as never);
    secondRateStore.init({ windowMs: 60_000 } as never);
    const rateKey = randomUUID();
    await firstRateStore.resetKey(rateKey);
    await firstRateStore.increment(rateKey);
    const sharedRate = await secondRateStore.increment(rateKey);
    if (sharedRate.totalHits !== 2) throw new Error('Rate limit nao foi compartilhado.');
    await secondRateStore.resetKey(rateKey);

    const firstSessionStore = new RedisSessionActivityStore();
    const secondSessionStore = new RedisSessionActivityStore();
    const sessionId = randomUUID();
    const sessionToken = accessToken(sessionId);
    await firstSessionStore.establish(sessionToken);
    await secondSessionStore.assertAndTouch(sessionToken);
    const sessionDigest = createHmac(
      'sha256',
      process.env.AUTH_ATTEMPT_KEY_PEPPER ?? 'local-auth-attempt-pepper-change-me',
    )
      .update(sessionId)
      .digest('hex');
    const sessionKey = `qc:auth:sessions:v1:${sessionDigest}`;
    const redis = await getRedisClient();
    const ttl = await redis.pTTL(sessionKey);
    if (ttl < 3_500_000 || ttl > 3_600_000) throw new Error('TTL da sessao divergiu.');
    await redis.pExpire(sessionKey, 1);
    await new Promise((resolve) => setTimeout(resolve, 5));
    try {
      await firstSessionStore.assertAndTouch(sessionToken);
      throw new Error('Sessao inativa nao expirou.');
    } catch (error) {
      if (!(error instanceof AppError) || error.code !== ERROR_CODES.SESSAO_EXPIRADA) throw error;
    }

    process.stdout.write('redis_auth_attempt_e_sessao_distribuidos_ok\n');
  } finally {
    await firstInstance.registerSuccess(email).catch(() => undefined);
    await closeRedisClient();
  }
}

void main();
