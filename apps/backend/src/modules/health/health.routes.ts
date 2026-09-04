import { Router } from 'express';

import { env } from '../../config/env';

export const healthRoutes = Router();

healthRoutes.get('/health', (_req, res) => {
  res.json({
    data: {
      status: 'ok',
      service: 'quero-cuidar-backend',
      version: '0.1.0',
      timestamp: new Date().toISOString(),
      environment: env.NODE_ENV,
    },
  });
});
