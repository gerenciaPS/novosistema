import pinoHttp from 'pino-http';
import { randomUUID } from 'node:crypto';

import { logger } from '../../config/logger';

export const requestLogger = pinoHttp({
  logger,
  genReqId: (req) => req.headers['x-request-id']?.toString() ?? randomUUID(),
  customProps: (req) => ({
    requestId: req.headers['x-request-id']?.toString(),
  }),
});
