import { z } from 'zod';

export const ApiUrlSchema = z.union([
  z.string().url(),
  z.string().regex(/^\/(?!\/)/, 'A URL relativa da API deve comecar com uma barra'),
]);

const EnvSchema = z.object({
  VITE_API_URL: ApiUrlSchema.default('http://localhost:3000/api/v1'),
  VITE_SUPABASE_URL: z.string().url().default('http://127.0.0.1:54321'),
  VITE_SUPABASE_ANON_KEY: z.string().default('local-anon-key'),
  VITE_GOOGLE_MAPS_API_KEY: z.string().optional(),
  VITE_VAPID_PUBLIC_KEY: z.string().optional(),
});

export const env = EnvSchema.parse(import.meta.env);
