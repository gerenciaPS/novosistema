import { describe, expect, it } from 'vitest';

import { generateRecoveryCodes, hashRecoveryCode } from '../auth-recovery-codes';

describe('codigos de recuperacao MFA', () => {
  it('gera dez codigos unicos no formato seguro', () => {
    const codes = generateRecoveryCodes();

    expect(codes).toHaveLength(10);
    expect(new Set(codes)).toHaveLength(10);
    for (const code of codes) expect(code).toMatch(/^[A-HJ-NP-Z2-9]{4}(?:-[A-HJ-NP-Z2-9]{4}){2}$/);
  });

  it('normaliza o codigo antes de gerar o hash', () => {
    expect(hashRecoveryCode('abcd-efgh-jkmn')).toBe(hashRecoveryCode('  ABCD-EFGH-JKMN  '));
    expect(hashRecoveryCode('ABCD-EFGH-JKMN')).not.toContain('ABCD');
  });
});
