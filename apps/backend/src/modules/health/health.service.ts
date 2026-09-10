import { env } from '../../config/env';
import { getRedisClient } from '../../config/redis';

type DependencyState = 'disabled' | 'error' | 'ok';

export interface ReadinessDependencies {
  database?: () => Promise<unknown>;
  redis?: () => Promise<unknown>;
}

async function checkDatabase() {
  const response = await fetch(new URL('/rest/v1/rpc/healthcheck_database', env.SUPABASE_URL), {
    method: 'POST',
    headers: { apikey: env.SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
    body: '{}',
  });
  if (!response.ok) throw new Error('Supabase indisponivel');
}

async function checkRedis() {
  const client = await getRedisClient();
  await client.ping();
}

async function dependencyState(check: () => Promise<unknown>): Promise<DependencyState> {
  try {
    await check();
    return 'ok';
  } catch {
    return 'error';
  }
}

export async function checkReadiness(dependencies: ReadinessDependencies = {}) {
  const database = await dependencyState(dependencies.database ?? checkDatabase);
  const redis = env.REDIS_URL
    ? await dependencyState(dependencies.redis ?? checkRedis)
    : ('disabled' as const);

  return {
    status: database === 'ok' && redis !== 'error' ? ('ready' as const) : ('degraded' as const),
    dependencies: { database, redis },
  };
}
