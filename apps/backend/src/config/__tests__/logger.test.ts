import { PassThrough } from 'node:stream';

import pino from 'pino';
import { describe, expect, it } from 'vitest';

import { loggerRedact } from '../logger';

describe('logger', () => {
  it('remove credenciais dos cabecalhos HTTP', async () => {
    const output = new PassThrough();
    let log = '';
    output.on('data', (chunk) => {
      log += chunk.toString();
    });

    const testLogger = pino({ redact: loggerRedact }, output);
    testLogger.info({
      req: {
        headers: {
          authorization: 'Bearer access-token-secreto',
          cookie: 'qc_refresh=refresh-token-secreto',
        },
      },
      res: {
        headers: {
          'set-cookie': 'qc_refresh=novo-refresh-token-secreto; HttpOnly',
        },
      },
    });

    await new Promise<void>((resolve) => output.end(resolve));

    expect(log).not.toContain('access-token-secreto');
    expect(log).not.toContain('refresh-token-secreto');
    expect(log.match(/\[REDACTED\]/g)).toHaveLength(3);
  });
});
