import { env } from './env';

let storageClient: Promise<ReturnType<(typeof import('@supabase/supabase-js'))['createClient']>>;

export function getSupabaseClient() {
  storageClient ??= import('@supabase/supabase-js').then(({ createClient }) =>
    createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    }),
  );
  return storageClient;
}

export const getSupabaseStorage = getSupabaseClient;
