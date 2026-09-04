import { z } from 'zod';

export const HealthResponseSchema = z.object({
  data: z.object({
    status: z.literal('ok'),
    service: z.string(),
    version: z.string(),
    timestamp: z.string().datetime(),
    environment: z.string(),
  }),
});

export type HealthResponse = z.infer<typeof HealthResponseSchema>;
