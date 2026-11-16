import type { NextFunction, Request, Response } from 'express';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';

import { env } from '../../config/env';

const NetlifyHeaderSchema = z.object({ alg: z.literal('HS256') });
const NetlifyPayloadSchema = z.object({
  deploy_context: z.literal('production'),
  exp: z.number().int().positive(),
  iss: z.literal('netlify'),
  netlify_id: z.string().uuid(),
  site_url: z.string().url(),
});

function decodeJson(segment: string): unknown {
  return JSON.parse(Buffer.from(segment, 'base64url').toString('utf8'));
}

export interface NetlifyProxyVerification {
  expectedSiteId: string;
  expectedSiteUrls: string[];
  nowInSeconds?: number;
  secret: string;
}

export function verifyNetlifyProxySignature(
  signature: string,
  verification: NetlifyProxyVerification,
) {
  const segments = signature.split('.');
  if (segments.length !== 3) return false;

  const [encodedHeader, encodedPayload, encodedSignature] = segments;
  if (!encodedHeader || !encodedPayload || !encodedSignature) return false;

  try {
    NetlifyHeaderSchema.parse(decodeJson(encodedHeader));
    const payload = NetlifyPayloadSchema.parse(decodeJson(encodedPayload));
    const received = Buffer.from(encodedSignature, 'base64url');
    const expected = createHmac('sha256', verification.secret)
      .update(`${encodedHeader}.${encodedPayload}`)
      .digest();

    if (received.length !== expected.length || !timingSafeEqual(received, expected)) return false;

    const now = verification.nowInSeconds ?? Math.floor(Date.now() / 1000);
    return (
      payload.exp >= now &&
      payload.netlify_id === verification.expectedSiteId &&
      verification.expectedSiteUrls
        .map((siteUrl) => new URL(siteUrl).origin)
        .includes(new URL(payload.site_url).origin)
    );
  } catch {
    return false;
  }
}

export function createNetlifyProxyGuard(verification?: NetlifyProxyVerification) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!verification) return next();

    res.setHeader('Cache-Control', 'private, no-store');
    const signature = req.headers['x-nf-sign'];
    if (typeof signature !== 'string' || !verifyNetlifyProxySignature(signature, verification)) {
      res.status(403).json({
        error: {
          code: 'ACESSO_NEGADO',
          message: 'A API privada so pode ser acessada pelo aplicativo autorizado.',
        },
      });
      return;
    }

    next();
  };
}

export const netlifyProxyGuard = createNetlifyProxyGuard(
  env.NODE_ENV === 'production' && env.NETLIFY_PROXY_SECRET && env.NETLIFY_SITE_ID
    ? {
        expectedSiteId: env.NETLIFY_SITE_ID,
        expectedSiteUrls: [env.FRONTEND_URL, ...env.FRONTEND_ADDITIONAL_ORIGINS],
        secret: env.NETLIFY_PROXY_SECRET,
      }
    : undefined,
);
