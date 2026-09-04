import { createHmac, randomBytes } from 'node:crypto';

import { env } from '../../config/env';

const RECOVERY_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_COUNT = 10;
const CODE_LENGTH = 12;

function generateRecoveryCode() {
  const bytes = randomBytes(CODE_LENGTH);
  const characters = Array.from(bytes, (byte) => RECOVERY_CODE_ALPHABET[byte & 31] as string).join(
    '',
  );
  return characters.match(/.{4}/g)!.join('-');
}

export function generateRecoveryCodes() {
  const codes = new Set<string>();
  while (codes.size < CODE_COUNT) codes.add(generateRecoveryCode());
  return [...codes];
}

export function hashRecoveryCode(code: string) {
  return createHmac('sha256', env.MFA_RECOVERY_CODE_PEPPER)
    .update(code.trim().toUpperCase())
    .digest('hex');
}
