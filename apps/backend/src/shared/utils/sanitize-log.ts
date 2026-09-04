const CAMPOS_SENSIVEIS = new Set([
  'password',
  'senha',
  'token',
  'accesstoken',
  'refreshtoken',
  'qrcode',
  'codigos',
  'codigorecuperacao',
  'segredo',
  'uri',
  'secret',
  'apikey',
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
  'geolocalizacao',
  'foto',
  'selfie',
  'biometria',
  'video',
]);

export function sanitizeForLog(value: unknown): unknown {
  if (!value || typeof value !== 'object') return value;

  if (Array.isArray(value)) {
    return value.map((item) => sanitizeForLog(item));
  }

  const sanitized: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) {
    sanitized[key] = CAMPOS_SENSIVEIS.has(key.toLowerCase()) ? '[REDACTED]' : sanitizeForLog(item);
  }

  return sanitized;
}
