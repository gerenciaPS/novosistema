import express from 'express';
import { createHmac } from 'node:crypto';
import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { createNetlifyProxyGuard, type NetlifyProxyVerification } from './netlify-proxy-guard';

const verification: NetlifyProxyVerification = {
  expectedSiteId: '93320dbc-e9a7-436b-8f7f-a4312a40fcfd',
  expectedSiteUrls: ['https://querocuidar.com.br', 'https://quero-cuidar-novosistema.netlify.app'],
  nowInSeconds: 1_788_893_000,
  secret: 'segredo-de-teste-com-pelo-menos-32-caracteres',
};

function sign(overrides: Record<string, unknown> = {}) {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(
    JSON.stringify({
      deploy_context: 'production',
      exp: verification.nowInSeconds! + 60,
      iss: 'netlify',
      netlify_id: verification.expectedSiteId,
      site_url: verification.expectedSiteUrls[0],
      ...overrides,
    }),
  ).toString('base64url');
  const signature = createHmac('sha256', verification.secret)
    .update(`${header}.${payload}`)
    .digest('base64url');
  return `${header}.${payload}.${signature}`;
}

function appWithGuard(config?: NetlifyProxyVerification) {
  const app = express();
  app.use(createNetlifyProxyGuard(config));
  app.get('/health', (_req, res) => res.json({ status: 'ok' }));
  return app;
}

describe('proteção do proxy privado do Netlify', () => {
  it('aceita assinatura valida do site autorizado e desabilita cache', async () => {
    const response = await request(appWithGuard(verification))
      .get('/health')
      .set('x-nf-sign', sign());

    expect(response.status).toBe(200);
    expect(response.headers['cache-control']).toBe('private, no-store');
  });

  it('aceita o subdominio original do Netlify que pertence ao mesmo projeto', async () => {
    const response = await request(appWithGuard(verification))
      .get('/health')
      .set('x-nf-sign', sign({ site_url: verification.expectedSiteUrls[1] }));

    expect(response.status).toBe(200);
  });

  it.each([
    ['sem assinatura', undefined],
    ['assinatura adulterada', `${sign()}x`],
    ['assinatura expirada', sign({ exp: verification.nowInSeconds! - 1 })],
    ['outro site', sign({ netlify_id: 'd3fc0a51-56e2-46bb-a022-3d64ce39caf1' })],
    ['outro contexto', sign({ deploy_context: 'deploy-preview' })],
  ])('recusa %s', async (_cenario, signature) => {
    const pending = request(appWithGuard(verification)).get('/health');
    if (signature) pending.set('x-nf-sign', signature);

    const response = await pending;
    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('ACESSO_NEGADO');
  });

  it('permite desenvolvimento local quando a proteção não foi configurada', async () => {
    const response = await request(appWithGuard()).get('/health');
    expect(response.status).toBe(200);
  });
});
