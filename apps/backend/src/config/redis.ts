import { createClient } from 'redis';

import { env } from './env';
import { logger } from './logger';

export type RedisClient = ReturnType<typeof createClient>;

let redisClient: RedisClient | null = null;
let redisConnection: Promise<RedisClient> | null = null;

export async function getRedisClient() {
  if (!env.REDIS_URL) throw new Error('REDIS_URL nao configurada');
  if (!redisClient) {
    redisClient = createClient({ url: env.REDIS_URL });
    redisClient.on('error', () => {
      logger.error('Falha de conexao com o Redis');
    });
  }
  if (redisClient.isReady) return redisClient;
  if (!redisConnection) {
    redisConnection = redisClient
      .connect()
      .then(() => redisClient as RedisClient)
      .finally(() => {
        redisConnection = null;
      });
  }
  return redisConnection;
}

export async function closeRedisClient() {
  if (redisClient?.isOpen) await redisClient.close();
  redisClient = null;
  redisConnection = null;
}
