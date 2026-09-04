import rateLimit from 'express-rate-limit';
import { createHash } from 'node:crypto';

import { createRateLimitStore, rateLimitKey } from '../../config/rate-limit-store';

export function apiRateLimitKey(authorization: string | undefined, ip: string) {
  const match = authorization?.match(/^Bearer\s+(.+)$/i);
  if (!match?.[1]) return rateLimitKey('ip', ip);

  const credentialDigest = createHash('sha256').update(match[1]).digest('hex');
  return rateLimitKey('credencial', credentialDigest);
}

export const apiRateLimit = rateLimit({
  windowMs: 60_000,
  limit: 300,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) =>
    apiRateLimitKey(
      req.headers.authorization,
      req.ip ?? req.socket.remoteAddress ?? 'ip-desconhecido',
    ),
  store: createRateLimitStore('api'),
});

export const externalAccessRateLimit = rateLimit({
  windowMs: 15 * 60_000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => rateLimitKey(req.ip ?? req.socket.remoteAddress ?? 'ip-desconhecido'),
  store: createRateLimitStore('external-access'),
  message: {
    error: {
      code: 'LIMITE_EXCEDIDO',
      message: 'Muitas tentativas. Aguarde para tentar novamente.',
    },
  },
});
