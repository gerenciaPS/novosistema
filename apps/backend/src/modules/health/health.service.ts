import { env } from '../../config/env';
import { getRedisClient } from '../../config/redis';
import { createSupabaseAuthClient } from '../../config/supabase';

type DependencyState = 'disabled' | 'error' | 'ok';

export interface ReadinessDependencies {
  database?: () => Promise<unknown>;
  redis?: () => Promise<unknown>;
}

async function checkDatabase() {
  const { error } = await createSupabaseAuthClient()
    .from('usuarios')
    .select('id', { count: 'exact', head: true });
  if (error) throw error;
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
