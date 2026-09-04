import { describe, expect, it } from 'vitest';

import { rateLimitKey } from '../rate-limit-store';

describe('chaves do rate limit', () => {
  it('pseudonimiza email e IP de forma estavel', () => {
    const first = rateLimitKey(' 127.0.0.1 ', ' Pessoa@Example.com ');
    const second = rateLimitKey('127.0.0.1', 'pessoa@example.com');

    expect(first).toMatch(/^[a-f0-9]{64}$/);
    expect(first).toBe(second);
    expect(first).not.toContain('pessoa');
    expect(first).not.toContain('127.0.0.1');
  });
});
