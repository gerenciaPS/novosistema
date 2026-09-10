import { describe, expect, it } from 'vitest';

import { RedefinirSenhaBodySchema } from './auth';

describe('RedefinirSenhaBodySchema', () => {
  const senha = 'Nova@Senha123';

  it('aceita token_hash de template customizado', () => {
    expect(RedefinirSenhaBodySchema.safeParse({ tokenHash: 'a'.repeat(32), senha }).success).toBe(
      true,
    );
  });

  it('aceita sessao temporaria do callback padrao do Supabase', () => {
    expect(
      RedefinirSenhaBodySchema.safeParse({
        accessToken: 'access-token-temporario',
        refreshToken: 'refresh-token-temporario',
        senha,
      }).success,
    ).toBe(true);
  });

  it('recusa credenciais de recuperacao incompletas', () => {
    expect(
      RedefinirSenhaBodySchema.safeParse({ accessToken: 'access-token-temporario', senha }).success,
    ).toBe(false);
  });
});
