import pino from 'pino';

import { env } from './env';

export const loggerRedact = {
  paths: [
    'req.headers.authorization',
    'req.headers.cookie',
    'req.headers.x-nf-sign',
    'req.headers.x-nf-netlify-proxy',
    'res.headers["set-cookie"]',
    'password',
    'senha',
    'token',
    'accessToken',
    'refreshToken',
    'qrCode',
    'codigos',
    'codigoRecuperacao',
    'segredo',
    'uri',
    'secret',
    'apiKey',
    'authorization',
    'cookie',
    'set-cookie',
    'cpf',
    'rg',
    'diagnostico',
    'medicacao',
    'medicamentos',
    'prontuario',
    'latitude',
    'longitude',
    'foto',
    'selfie',
    'biometria',
    'video',
  ],
  censor: '[REDACTED]',
};

export const logger = pino({
  level: env.NODE_ENV === 'production' ? 'info' : 'debug',
  transport:
    env.NODE_ENV === 'production'
      ? undefined
      : {
          target: 'pino-pretty',
          options: {
            colorize: true,
            translateTime: 'SYS:standard',
          },
        },
  redact: loggerRedact,
});
