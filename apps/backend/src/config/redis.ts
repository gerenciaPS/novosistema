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
  const client = redisClient;
  if (client.isReady || client.isOpen) return client;
  if (redisConnection) return redisConnection;

  const connection = client
    .connect()
    .then(() => client)
    .catch((error: unknown) => {
      if (redisClient === client && !client.isOpen) redisClient = null;
      throw error;
      })
      .finally(() => {
        if (redisClient === client) redisConnection = null;
      });
  redisConnection = connection;
  return connection;
}

export async function closeRedisClient() {
  const client = redisClient;
  redisClient = null;
  redisConnection = null;
  if (client?.isOpen) await client.close();
}
