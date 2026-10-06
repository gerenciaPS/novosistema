import { describe, expect, it } from 'vitest';

import { RevisarDocumentoProfissionalBodySchema } from './perfil-midias';

describe('revisao documental profissional', () => {
  it('permite aprovacao sem motivo', () => {
    expect(RevisarDocumentoProfissionalBodySchema.parse({ status: 'aprovado' })).toEqual({
      status: 'aprovado',
      motivo: '',
    });
  });

  it('exige motivo objetivo para rejeicao', () => {
    expect(
      RevisarDocumentoProfissionalBodySchema.safeParse({
        status: 'rejeitado',
        motivo: 'curto',
      }).success,
    ).toBe(false);
  });
});
