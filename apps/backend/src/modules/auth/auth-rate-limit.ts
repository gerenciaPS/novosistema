import { ERROR_CODES } from '@quero-cuidar/shared';
import type { Request, Response } from 'express';
import rateLimit from 'express-rate-limit';

import { createRateLimitStore, rateLimitKey } from '../../config/rate-limit-store';

function sendLimitExceeded(_req: Request, res: Response) {
  res.status(429).json({
    error: {
      code: ERROR_CODES.LIMITE_EXCEDIDO,
      message: 'Limite de tentativas excedido. Tente novamente mais tarde.',
    },
  });
}

function clientIp(req: Request) {
  return req.socket.remoteAddress ?? 'ip-desconhecido';
}

function emailFromBody(req: Request) {
  if (!req.body || typeof req.body !== 'object' || !('email' in req.body)) return 'sem-email';
  return String(req.body.email).trim().toLowerCase();
}

export const registerRateLimit = rateLimit({
  windowMs: 60 * 60_000,
  limit: 3,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => rateLimitKey(clientIp(req)),
  store: createRateLimitStore('register'),
  handler: sendLimitExceeded,
});

export const loginRateLimit = rateLimit({
  windowMs: 15 * 60_000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => rateLimitKey(clientIp(req), emailFromBody(req)),
  store: createRateLimitStore('login'),
  handler: sendLimitExceeded,
});

export const recoveryRateLimit = rateLimit({
  windowMs: 15 * 60_000,
  limit: 3,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => rateLimitKey(emailFromBody(req)),
  store: createRateLimitStore('recovery'),
  handler: sendLimitExceeded,
});
