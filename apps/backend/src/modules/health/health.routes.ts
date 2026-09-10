import { Router } from 'express';

import { env } from '../../config/env';
import { checkReadiness } from './health.service';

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

healthRoutes.get('/health/live', (_req, res) => {
  res.json({ data: { status: 'ok', timestamp: new Date().toISOString() } });
});

healthRoutes.get('/health/ready', async (_req, res, next) => {
  try {
    const readiness = await checkReadiness();
    res.status(readiness.status === 'ready' ? 200 : 503).json({
      data: { ...readiness, timestamp: new Date().toISOString() },
    });
  } catch (error) {
    next(error);
  }
});
