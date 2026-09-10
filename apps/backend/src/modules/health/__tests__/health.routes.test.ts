import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { createApp } from '../../../app';

describe('GET /api/v1/health', () => {
  it('deve retornar status ok', async () => {
    const response = await request(createApp()).get('/api/v1/health');

    expect(response.status).toBe(200);
    expect(response.body.data.status).toBe('ok');
    expect(response.body.data.service).toBe('quero-cuidar-backend');
  });

  it('aceita a origem local por endereco IP fora de producao', async () => {
    const response = await request(createApp())
      .get('/api/v1/health')
      .set('Origin', 'http://127.0.0.1:5173');

    expect(response.status).toBe(200);
    expect(response.headers['access-control-allow-origin']).toBe('http://127.0.0.1:5173');
  });

  it('expoe uma verificacao de processo independente das dependencias', async () => {
    const response = await request(createApp()).get('/api/v1/health/live');

    expect(response.status).toBe(200);
    expect(response.body.data.status).toBe('ok');
  });
});
